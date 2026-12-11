"""DB-aware conversational intake assistant with explicit confirmation & final prompt generation."""
from __future__ import annotations

import json
import logging
import re
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from http.client import HTTPException as HttpProtocolError
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import logfire
from sqlalchemy import text

from app.core.config import Settings
from app.schemas.application import (
    IntakeChatRequest,
    IntakeChatResponse,
    IntakeDbContext,
    IntakeDraft,
)

logger = logging.getLogger(__name__)

ALLOWED_CATEGORIES = [
    "IT Infrastructure",
    "Cloud & Networking",
    "R&D Equipment",
    "Workplace & Facilities",
    "Cybersecurity & Access",
    "Software & SaaS",
    "Other",
]

ALLOWED_DEPARTMENTS = [
    "AI Research & ML",
    "Core Infrastructure",
    "Product Engineering",
    "Hardware Engineering",
    "InfoSec",
    "Workplace Operations",
]

INDIAN_CITIES = [
    "Bengaluru",
    "Bangalore",
    "Mumbai",
    "Pune",
    "Hyderabad",
    "Noida",
    "Gurugram",
    "Gurgaon",
    "Delhi NCR",
    "Delhi",
    "Chennai",
    "Varanasi",
    "Ahmedabad",
    "Kolkata",
    "Jaipur",
    "Kochi",
]

CONFIRM_WORDS = {
    "confirm",
    "confirmed",
    "yes",
    "yep",
    "yeah",
    "haan",
    "ha",
    "ok",
    "okay",
    "submit",
    "proceed",
    "done",
    "go ahead",
    "launch",
    "kar do",
    "kardo",
    "sahi hai",
}

REQUIRED_LABELS = {
    "itemName": "item",
    "quantity": "quantity",
    "estimatedUnitPrice": "unit budget",
    "requestedBy": "your name",
    "requiredDeliveryDate": "delivery date",
    "title": "request title",
    "description": "description",
    "justification": "business reason",
}


_MAX_DRAFT_QUANTITY = 100000
_MAX_DRAFT_PRICE = Decimal("999999999999.99")
_DRAFT_STRING_LIMITS = {
    "title": 240,
    "itemName": 500,
    "description": 3000,
    "justification": 3000,
    "department": 160,
    "requestedBy": 200,
    "deliveryLocation": 240,
}
_NON_NAME_FIRST_WORDS = {
    "a", "about", "actually", "an", "asking", "checking", "confirming",
    "done", "drafting", "for", "from", "here", "in", "just", "looking",
    "need", "needing", "ok", "okay", "on", "ordering", "procuring", "ready",
    "requesting", "the", "trying", "urgent", "want", "with",
}
_NAME_STOP_WORDS = (
    r"\b(?:and|for|with|from|in|on|by|at|under|max|around|delivery|deliver|"
    r"needed|need|want|budget|price|cost|qty|quantity|unit|per|rs|inr|usd|"
    r"confirm|required|req|deadline|before)\b"
)


def _tokens(value: str) -> list[str]:
    return [tok for tok in re.findall(r"[a-z0-9]+", value.casefold()) if len(tok) >= 3]


def _singularize(token: str) -> str:
    if token.endswith(("shes", "ches", "xes", "zes", "sses")) and len(token) > 4:
        return token[:-2]
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith("s") and not token.endswith("ss") and len(token) > 3:
        return token[:-1]
    return token


def _score_distinct_items(text_value: str, distinct_items: list[str]) -> tuple[str | None, list[str]]:
    tokens = [_singularize(tok) for tok in _tokens(text_value)]
    if not tokens:
        return None, []
    scored: list[tuple[int, str]] = []
    for key in distinct_items:
        key_tokens = set(_tokens(key))
        hits = sum(
            1
            for stem in tokens
            if stem in key_tokens
            or (len(stem) >= 4 and any(kt.startswith(stem) for kt in key_tokens))
            or re.search(rf"\b{re.escape(stem)}", key) is not None
        )
        if hits > 0:
            scored.append((hits, key))
    scored.sort(key=lambda pair: (-pair[0], pair[1]))
    suggested = [pair[1].title() for pair in scored[:5]]
    return (scored[0][1] if scored else None), suggested


def _extract_requester_name(text_value: str) -> str | None:
    match = re.search(
        r"(?:my name is|requested by|requester(?:\s+name)?|i am|this is|name\s*[:\-])\s*[:\-]?\s*([A-Za-z][A-Za-z.\s']{1,50})",
        text_value,
        re.I,
    )
    if not match:
        return None
    raw = re.split(r"[,.;\n]|" + _NAME_STOP_WORDS, match.group(1), maxsplit=1, flags=re.I)[0]
    words = [w for w in raw.strip().split() if w]
    if not words or len(words) > 4:
        return None
    if words[0].casefold() in _NON_NAME_FIRST_WORDS:
        return None
    cleaned = " ".join(words)[:200]
    return cleaned.title() if len(cleaned) >= 2 else None


def _city_in_text(value: str) -> str | None:
    """Find the last named delivery city, including common alternate names."""
    matches = (
        (match.start(), city)
        for city in INDIAN_CITIES
        for match in re.finditer(rf"\b{re.escape(city)}\b", value, re.I)
    )
    found = max(matches, default=None)
    if found is None:
        return None
    return {"Bangalore": "Bengaluru", "Gurgaon": "Gurugram"}.get(found[1], found[1])


def _is_confirmation(text_value: str) -> bool:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text_value.casefold()).strip()
    if cleaned in CONFIRM_WORDS:
        return True
    words = set(cleaned.split())
    return bool(words & {"confirm", "confirmed", "submit", "launch"}) and not bool(
        words & {"no", "not", "nahi", "change", "edit", "wait"}
    )


def _parse_flexible_date(raw: Any) -> date | None:
    if isinstance(raw, date):
        return raw
    if not isinstance(raw, str):
        return None
    text_val = raw.strip()
    if not text_val:
        return None
    for fmt in (
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%d %b %Y",
        "%d %B %Y",
        "%b %d, %Y",
        "%B %d, %Y",
        "%b %d %Y",
        "%B %d %Y",
    ):
        try:
            return datetime.strptime(text_val, fmt).date()
        except ValueError:
            continue
    return None


def _parse_bounded_price(raw_num: str, *, thousands: bool = False) -> Decimal | None:
    try:
        val = Decimal(raw_num)
    except InvalidOperation:
        return None
    if thousands:
        val *= Decimal("1000")
    exponent = val.as_tuple().exponent
    if isinstance(exponent, int) and exponent < -2:
        val = val.quantize(Decimal("0.01"))
    if Decimal("0") < val <= _MAX_DRAFT_PRICE:
        return val
    return None


def _sanitize_llm_draft(base: IntakeDraft, raw_patch: dict[str, Any] | None) -> IntakeDraft:
    """Safely merge LLM-returned fields onto existing draft without wiping values with null/empty."""
    merged = base.model_dump()
    if not isinstance(raw_patch, dict):
        return base

    for key, val in raw_patch.items():
        if key not in merged or val is None:
            continue
        if isinstance(val, str):
            val = val.strip()
            if not val:
                continue

        if key == "quantity":
            if isinstance(val, int) and not isinstance(val, bool) and 1 <= val <= _MAX_DRAFT_QUANTITY:
                merged[key] = val
            else:
                m = re.search(r"\d+", str(val))
                if m:
                    parsed_qty = int(m.group(0))
                    if 1 <= parsed_qty <= _MAX_DRAFT_QUANTITY:
                        merged[key] = parsed_qty
        elif key == "estimatedUnitPrice":
            cleaned = re.sub(r"[^0-9.]", "", str(val))
            if cleaned:
                parsed_price = _parse_bounded_price(cleaned)
                if parsed_price is not None:
                    merged[key] = parsed_price
        elif key == "requiredDeliveryDate":
            parsed_date = _parse_flexible_date(val)
            if parsed_date is not None:
                merged[key] = parsed_date
        elif key == "specifications":
            if isinstance(val, list):
                cleaned_specs = [str(s).strip() for s in val if str(s).strip()]
                if cleaned_specs:
                    merged[key] = cleaned_specs[:30]
            elif isinstance(val, str) and val:
                merged[key] = [s.strip() for s in val.split(",") if s.strip()][:30]
        elif key == "currency":
            code = str(val).upper()
            if re.match(r"^[A-Z]{3}$", code):
                merged[key] = code
        elif key == "category":
            matched_cat = next((c for c in ALLOWED_CATEGORIES if c.casefold() == str(val).casefold()), None)
            merged[key] = matched_cat or str(val)[:100]
        elif key in _DRAFT_STRING_LIMITS:
            merged[key] = str(val)[: _DRAFT_STRING_LIMITS[key]]
        else:
            merged[key] = val

    return IntakeDraft.model_validate(merged)


def lookup_db_context(
    connection, draft: IntakeDraft, latest_text: str
) -> tuple[IntakeDbContext, str | None]:
    """Query Postgres inventory and supplier catalogue to ground the intake assistant."""
    distinct_items = connection.execute(
        text("SELECT DISTINCT item_key FROM public.supplier_offers ORDER BY item_key LIMIT 100")
    ).scalars().all()

    search_item = draft.itemName.strip()
    matched_item_key: str | None = None
    suggested_items: list[str] = []

    if search_item:
        lower_search = search_item.casefold()
        for key in distinct_items:
            if key == lower_search or lower_search in key or key in lower_search:
                matched_item_key = key
                break
        if not matched_item_key:
            matched_item_key, suggested_items = _score_distinct_items(search_item, distinct_items)
    else:
        matched_item_key, suggested_items = _score_distinct_items(latest_text, distinct_items)

    inv_match: dict | None = None
    inv_lookup_name = matched_item_key or search_item
    checked_city = _city_in_text(latest_text) or _city_in_text(draft.deliveryLocation) or draft.deliveryLocation.strip() or None
    if inv_lookup_name and checked_city:
        alternate_city = {"Bengaluru": "Bangalore", "Gurugram": "Gurgaon"}.get(checked_city)
        inv_row = connection.execute(
            text(
                """SELECT sku, product_name, available_quantity, reserved_quantity, storage_location
                FROM public.inventory_items
                WHERE (lower(product_name) = lower(:name)
                   OR lower(product_name) ILIKE :like_name)
                  AND (lower(storage_location) LIKE :city_like
                    OR lower(storage_location) LIKE :alternate_city_like)
                ORDER BY updated_at DESC LIMIT 1"""
            ),
            {
                "name": inv_lookup_name,
                "like_name": f"%{inv_lookup_name}%",
                "city_like": f"%{checked_city.casefold()}%",
                "alternate_city_like": f"%{(alternate_city or checked_city).casefold()}%",
            },
        ).mappings().first()
        if inv_row:
            free_qty = max(0, int(inv_row["available_quantity"]) - int(inv_row["reserved_quantity"]))
            inv_match = {
                "sku": inv_row["sku"],
                "productName": inv_row["product_name"],
                "availableQuantity": int(inv_row["available_quantity"]),
                "reservedQuantity": int(inv_row["reserved_quantity"]),
                "freeQuantity": free_qty,
                "storageLocation": inv_row["storage_location"],
            }

    offers_count = 0
    active_vendors_count = 0
    min_price: float | None = None
    max_price: float | None = None
    specs: list[str] = []

    if matched_item_key:
        stats = connection.execute(
            text(
                """SELECT count(*) AS total_offers,
                          count(DISTINCT CASE WHEN lower(v.status) IN ('active','approved','preferred') THEN v.vendor_id END) AS active_vendors,
                          min(NULLIF(o.terms->>'unitPrice', '')::numeric) AS min_price,
                          max(NULLIF(o.terms->>'unitPrice', '')::numeric) AS max_price
                   FROM public.supplier_offers o
                   JOIN public.vendors v USING (vendor_id)
                   WHERE o.item_key = :item_key AND o.verified = true"""
            ),
            {"item_key": matched_item_key},
        ).mappings().first()
        if stats:
            offers_count = int(stats["total_offers"] or 0)
            active_vendors_count = int(stats["active_vendors"] or 0)
            min_price = float(stats["min_price"]) if stats["min_price"] is not None else None
            max_price = float(stats["max_price"]) if stats["max_price"] is not None else None

        spec_rows = connection.execute(
            text(
                """SELECT DISTINCT o.terms->>'specifications' AS spec
                   FROM public.supplier_offers o
                   WHERE o.item_key = :item_key AND o.verified = true
                     AND COALESCE(o.terms->>'specifications', '') <> ''
                   LIMIT 6"""
            ),
            {"item_key": matched_item_key},
        ).scalars().all()
        specs = [str(s) for s in spec_rows if s]
    elif not suggested_items:
        suggested_items = [str(k).title() for k in distinct_items[:6]]

    return (
        IntakeDbContext(
            inventory_match=inv_match,
            inventory_checked_location=checked_city if inv_lookup_name else None,
            matching_offers_count=offers_count,
            active_vendors_count=active_vendors_count,
            min_unit_price=min_price,
            max_unit_price=max_price,
            available_specs=specs,
            suggested_items=suggested_items,
        ),
        matched_item_key,
    )


def _fallback_extract(text_value: str, draft: IntakeDraft, matched_item: str | None) -> IntakeDraft:
    data = draft.model_dump()
    if not data["itemName"] and matched_item:
        data["itemName"] = matched_item.title()

    qty_match = re.search(
        r"\b(\d{1,5})\s+(?:[a-z0-9\-\.&]+\s+){0,4}(?:units?|pcs?|pieces?|nos?|laptops?|monitors?|docks?|switches?|chairs?|printers?|workstations?|licenses?|keys?|combos?|desks?|webcams?|ssds?|appliances?|terminals?|shredders?|ups|multimeters?|oscilloscopes?|boxes?|points?)\b",
        text_value,
        re.I,
    )
    if not qty_match and not data["quantity"]:
        qty_match = re.search(r"\b(?:need|want|procure|buy|order|qty)\s*[:\s]*(\d{1,5})\b", text_value, re.I)
    if not qty_match and not data["quantity"] and re.fullmatch(r"\s*\d{1,4}\s*", text_value):
        qty_match = re.search(r"(\d{1,4})", text_value)
    if qty_match:
        qty = int(qty_match.group(1))
        if 1 <= qty <= _MAX_DRAFT_QUANTITY:
            data["quantity"] = qty

    price_match = re.search(
        r"(?:₹|rs\.?|inr|usd|\$|budget|price|cost|around|max|ceiling|under)\s*(?:is|of|at)?\s*[:\-]?\s*(?:₹|rs\.?|inr|\$)?\s*([0-9,]+(?:\.[0-9]{1,2})?)\s*(k)?\b",
        text_value,
        re.I,
    )
    if not price_match:
        price_match = re.search(
            r"\b([0-9,]+(?:\.[0-9]{1,2})?)\s*(k)?\s*(?:₹|rs\.?|inr|usd|rupees|/\s*unit|per\s+unit)\b",
            text_value,
            re.I,
        )
    if not price_match and data["quantity"] and not data["estimatedUnitPrice"]:
        price_match = re.fullmatch(r"\s*([0-9,]+(?:\.[0-9]{1,2})?)\s*(k)?\s*", text_value, re.I)
    if price_match:
        raw_num = price_match.group(1).replace(",", "")
        parsed_price = _parse_bounded_price(raw_num, thousands=bool(price_match.group(2)))
        if parsed_price is not None:
            data["estimatedUnitPrice"] = parsed_price

    if "usd" in text_value.casefold() or "$" in text_value:
        data["currency"] = "USD"
    elif "inr" in text_value.casefold() or "₹" in text_value or re.search(r"\brs\.?\b", text_value, re.I):
        data["currency"] = "INR"

    city = _city_in_text(text_value)
    if city:
        data["deliveryLocation"] = city

    for dept in ALLOWED_DEPARTMENTS:
        if dept.casefold() in text_value.casefold():
            data["department"] = dept
            break
    date_match = re.search(r"\b(20\d{2}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]20\d{2})\b", text_value)
    if not date_match:
        date_match = re.search(
            r"\b(\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}|[A-Za-z]{3,9}\s+\d{1,2},?\s+20\d{2})\b",
            text_value,
        )
    if date_match:
        parsed_d = _parse_flexible_date(date_match.group(1))
        if parsed_d:
            data["requiredDeliveryDate"] = parsed_d
    elif not data["requiredDeliveryDate"]:
        days_match = re.search(r"\bin\s+(\d{1,3})\s+days?\b", text_value, re.I)
        if days_match:
            data["requiredDeliveryDate"] = date.today() + timedelta(days=int(days_match.group(1)))

    requester_name = _extract_requester_name(text_value)
    if requester_name:
        data["requestedBy"] = requester_name

    spec_hits = []
    for pattern in [r"\b\d+\s*GB\s*RAM\b", r"\b\d+\s*(?:GB|TB)\s*SSD\b", r"\b4K\b", r"\bQHD\b", r"\bFHD\b", r"\bHDMI\b", r"\bUSB-?C\b", r"\bPoE\+?\b", r"\b65W\b", r"\bIPS\b"]:
        for m in re.findall(pattern, text_value, re.I):
            if m not in spec_hits:
                spec_hits.append(m)
    if spec_hits:
        merged = list(dict.fromkeys([*(data["specifications"] or []), *spec_hits]))
        data["specifications"] = merged

    return IntakeDraft.model_validate(data)


def _call_gemini_intake(
    messages: list[dict[str, str]],
    draft: IntakeDraft,
    db_context: IntakeDbContext,
    matched_item: str | None,
    settings: Settings,
) -> tuple[IntakeDraft, str] | None:
    key = settings.gemini_api_key
    if not key or not key.get_secret_value():
        return None

    system_prompt = (
        "You are ProcurePilot's friendly Indian procurement intake assistant. "
        "Help the user draft a purchase request using the supplied database context. "
        "Extract only details the user actually provided; do not guess a budget, requester, or date from catalogue data. "
        "Department and delivery location are optional context. Never ask the user for either; if volunteered, retain them without making them part of the conversation. "
        "Inventory is location-specific: mention a stock count only when inventory_match is present and its storageLocation is in the requested city. "
        "If inventory_match is absent, do not claim stock is zero; omit inventory claims from the conversational reply. "
        "The supplier offer count is only an item-level catalogue match, not a promise that offers meet the user's specifications, quantity, or delivery date. "
        "Never invent stock counts, compatible quotations, vendor prices, or verified availability. "
        f"Preferred exact catalogue item name when matching: {matched_item.title() if matched_item else 'N/A'}. "
        f"Allowed categories: {ALLOWED_CATEGORIES}. "
        f"Today's date is {date.today().isoformat()}. Default currency is INR. "
        "CRITICAL: Keep all already-populated fields from current_draft unless the user explicitly changes them. "
        "Omit unknown fields or keep current_draft values; NEVER return placeholder strings for dates. "
        "Return strict JSON with keys: "
        "'draft' (object with: title, itemName, category, description, justification, "
        "quantity (integer or null), estimatedUnitPrice (number or null), currency (3-letter code), "
        "department, requestedBy, requiredDeliveryDate (YYYY-MM-DD or null), deliveryLocation, specifications (list of strings)) and "
        "'reply' (warm, concise, plain English/Hinglish; acknowledge the item and quantity, state only verified database facts, and ask for missing required details together)."
    )
    user_payload = {
        "current_draft": draft.model_dump(mode="json"),
        "db_context": db_context.model_dump(mode="json"),
        "conversation": messages[-10:],
    }
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(user_payload, ensure_ascii=False)}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "maxOutputTokens": 900,
        },
    }
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.rag_generation_model}:generateContent"
    )
    req = Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": key.get_secret_value()},
        method="POST",
    )
    try:
        with urlopen(req, timeout=25) as resp:
            raw = json.loads(resp.read())
        text_out = raw["candidates"][0]["content"]["parts"][0]["text"].strip()
        if text_out.startswith("```"):
            text_out = re.sub(r"^```(?:json)?\s*|\s*```$", "", text_out, flags=re.I)
        parsed = json.loads(text_out)
        if not isinstance(parsed, dict):
            raise ValueError("Gemini intake output must be a JSON object")
        updated_draft = _sanitize_llm_draft(draft, parsed.get("draft"))
        reply = str(parsed.get("reply") or "").strip()
        return updated_draft, reply
    except (
        HTTPError,
        URLError,
        HttpProtocolError,
        TimeoutError,
        OSError,
        ValueError,
        KeyError,
        IndexError,
        TypeError,
    ) as exc:
        logger.warning("Gemini intake extraction fell back to deterministic parser: %s", type(exc).__name__)
        return None


def _auto_fill_prose(draft: IntakeDraft) -> IntakeDraft:
    """Fill clean default title/description/justification once core item + qty are present."""
    data = draft.model_dump()
    if data["itemName"] and data["quantity"]:
        spec_part = f" with {', '.join(data['specifications'])}" if data["specifications"] else ""
        if len((data["title"] or "").strip()) < 3:
            data["title"] = f"{data['quantity']}x {data['itemName']}"[:240]
        if len((data["description"] or "").strip()) < 5:
            data["description"] = f"Procure {data['quantity']} units of {data['itemName']}{spec_part}."
        if len((data["justification"] or "").strip()) < 5:
            data["justification"] = "Required for planned work and project delivery."
    return IntakeDraft.model_validate(data)


def _missing_fields(draft: IntakeDraft) -> list[str]:
    missing: list[str] = []
    if len(draft.itemName.strip()) < 2:
        missing.append("itemName")
    if draft.quantity is None or draft.quantity < 1:
        missing.append("quantity")
    if draft.estimatedUnitPrice is None or draft.estimatedUnitPrice <= 0:
        missing.append("estimatedUnitPrice")
    if len(draft.requestedBy.strip()) < 2:
        missing.append("requestedBy")
    if draft.requiredDeliveryDate is None:
        missing.append("requiredDeliveryDate")
    if len(draft.title.strip()) < 3:
        missing.append("title")
    if len(draft.description.strip()) < 5:
        missing.append("description")
    if len(draft.justification.strip()) < 5:
        missing.append("justification")
    return missing


def _clear_unstated_core_fields(base: IntakeDraft, updated: IntakeDraft, latest_text: str) -> IntakeDraft:
    """Keep catalogue prices and office names from becoming user-supplied details."""
    patch: dict[str, Any] = {}
    if base.estimatedUnitPrice is None and not re.search(
        r"₹|\b(?:budget|price|cost|inr|rs|per unit|each|under|maximum|ceiling)\b",
        latest_text,
        re.I,
    ):
        patch["estimatedUnitPrice"] = None
    if not base.department and not (
        re.search(r"\b(?:department|team)\b", latest_text, re.I)
        or any(dept.casefold() in latest_text.casefold() for dept in ALLOWED_DEPARTMENTS)
    ):
        patch["department"] = ""
    return updated.model_copy(update=patch) if patch else updated


def build_final_prompt(draft: IntakeDraft, db_context: IntakeDbContext) -> str:
    """Generate the final structured procurement prompt after collecting user data."""
    total = (
        (Decimal(draft.quantity) * draft.estimatedUnitPrice).quantize(Decimal("0.01"))
        if draft.quantity and draft.estimatedUnitPrice
        else Decimal("0.00")
    )
    specs_text = ", ".join(draft.specifications) if draft.specifications else "Standard enterprise spec"
    inv = db_context.inventory_match
    stock_note = (
        f"Inventory record ({inv['sku']}): {inv['freeQuantity']} free units."
        if inv
        else "Inventory availability is unverified."
    )
    catalogue_note = (
        f"Catalogue match: {db_context.active_vendors_count} active Indian suppliers "
        f"({db_context.matching_offers_count} verified offers"
        + (
            f", {draft.currency} {db_context.min_unit_price:,.0f}–{db_context.max_unit_price:,.0f}/unit"
            if db_context.min_unit_price is not None and db_context.max_unit_price is not None
            else ""
        )
        + "; item-level matches only, specifications and delivery still need validation)."
    )
    return (
        f"Procure {draft.quantity} units of {draft.itemName} ({draft.category}) "
        f"requiring [{specs_text}] (Requested by {draft.requestedBy}) "
        f"needed by {draft.requiredDeliveryDate}. "
        f"Budget ceiling: {draft.currency} {draft.estimatedUnitPrice:,.2f}/unit "
        f"(Total {draft.currency} {total:,.2f}). "
        f"Justification: {draft.justification} "
        f"[DB Context — {stock_note} {catalogue_note}]"
    )


def _build_db_summary_reply(
    draft: IntakeDraft, db_context: IntakeDbContext, missing: list[str]
) -> str:
    parts: list[str] = []
    if draft.itemName and draft.quantity:
        parts.append(f"Got it — {draft.quantity} {draft.itemName}.")
    if db_context.inventory_match:
        inv = db_context.inventory_match
        parts.append(
            f"I found {inv['freeQuantity']} available units in inventory."
        )
    if db_context.matching_offers_count > 0:
        parts.append(
            f"I found {db_context.matching_offers_count} catalogue offers to verify."
        )
    elif db_context.suggested_items:
        parts.append("Matching items in our Indian catalogue: " + ", ".join(db_context.suggested_items) + ".")

    if missing:
        labels = [REQUIRED_LABELS.get(field, field) for field in missing]
        parts.append("To continue, please share " + ", ".join(labels) + ".")
    return " ".join(parts) or "Tell me which item, quantity, unit budget, requester name, and delivery date you need."


def run_intake_chat(
    connection,
    payload: IntakeChatRequest,
    settings: Settings,
    on_event: Any = None,
) -> IntakeChatResponse:
    """Process one turn of DB-aware intake chat and produce confirmation + final prompt."""
    def emit(event: dict[str, Any]) -> None:
        if on_event is not None:
            on_event(event)

    latest_user = next(
        (m.content for m in reversed(payload.messages) if m.role == "user"), ""
    )
    with logfire.span("procurement.intake_chat", messages_count=len(payload.messages)) as span:
        emit({"type": "status", "message": "Checking warehouse stock & Indian supplier catalogue…"})
        db_context, matched_item = lookup_db_context(connection, payload.draft, latest_user)
        emit({"type": "db_context", "db_context": db_context.model_dump(mode="json")})
        emit({"type": "status", "message": "Extracting requirements & preparing response…"})

        gemini_out = _call_gemini_intake(
            [m.model_dump() for m in payload.messages],
            payload.draft,
            db_context,
            matched_item,
            settings,
        )
        if gemini_out is not None:
            updated_draft, _ = gemini_out
            updated_draft = _clear_unstated_core_fields(payload.draft, updated_draft, latest_user)
            # Run fallback extract on top only for any field still empty after Gemini.
            updated_draft = _fallback_extract(latest_user, updated_draft, matched_item)
        else:
            updated_draft = _fallback_extract(latest_user, payload.draft, matched_item)

        # Re-query when the extracted item or city differs from the initial lookup.
        if (
            updated_draft.itemName.strip().casefold() != payload.draft.itemName.strip().casefold()
            or updated_draft.deliveryLocation.strip().casefold()
            != (db_context.inventory_checked_location or "").casefold()
        ):
            db_context, matched_item = lookup_db_context(connection, updated_draft, latest_user)
            emit({"type": "db_context", "db_context": db_context.model_dump(mode="json")})

        if matched_item and (
            not updated_draft.itemName
            or matched_item in updated_draft.itemName.casefold()
        ):
            updated_draft = updated_draft.model_copy(update={"itemName": matched_item.title()})

        updated_draft = _auto_fill_prose(updated_draft)
        missing = _missing_fields(updated_draft)

        if missing:
            reply = _build_db_summary_reply(updated_draft, db_context, missing)
            span.set_attribute("stage", "gathering")
            return IntakeChatResponse(
                reply=reply,
                stage="gathering",
                draft=updated_draft,
                missing_fields=missing,
                db_context=db_context,
                final_prompt=None,
                ready_to_submit=False,
            )

        final_prompt = build_final_prompt(updated_draft, db_context)
        prior_missing = _missing_fields(payload.draft)
        was_ready_before = len(prior_missing) == 0
        if was_ready_before and _is_confirmation(latest_user):
            span.set_attribute("stage", "confirmed")
            return IntakeChatResponse(
                reply="Confirmed! Final procurement prompt generated — submitting your request and starting the agents.",
                stage="confirmed",
                draft=updated_draft,
                missing_fields=[],
                db_context=db_context,
                final_prompt=final_prompt,
                ready_to_submit=True,
            )

        confirm_reply = (
            _build_db_summary_reply(updated_draft, db_context, [])
            + " Please review the request details to launch the agents."
        )
        span.set_attribute("stage", "confirming")
        return IntakeChatResponse(
            reply=confirm_reply,
            stage="confirming",
            draft=updated_draft,
            missing_fields=[],
            db_context=db_context,
            final_prompt=final_prompt,
            ready_to_submit=True,
        )
