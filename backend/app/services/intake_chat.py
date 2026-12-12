"""DB-aware conversational intake assistant with explicit confirmation & final prompt generation."""
from __future__ import annotations

import json
import logging
import re
import time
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


def _score_distinct_items(
    text_value: str, distinct_items: list[str]
) -> tuple[str | None, list[str], list[str]]:
    """Score catalogue items against free text and flag close multi-item ambiguity."""
    tokens = [_singularize(tok) for tok in _tokens(text_value)]
    if not tokens:
        return None, [], []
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
    if not scored:
        return None, suggested, []

    top_score = scored[0][0]
    top_matches = [key for score, key in scored if score == top_score]
    cleaned_input = " ".join(tokens)
    exact_top = next((k for k in top_matches if k == text_value.strip().casefold() or k == cleaned_input), None)
    if exact_top:
        return exact_top, suggested, []

    if len(top_matches) >= 2:
        return None, suggested, [k.title() for k in top_matches[:4]]

    return scored[0][1], suggested, []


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


def _extract_item_switch_phrase(text_value: str) -> str | None:
    match = re.search(
        r"\b(?:change|switch|update|replace)\s+(?:the\s+)?(?:item|product)\s+(?:to|with)\s+([A-Za-z0-9\-\s&.+]{2,80})",
        text_value,
        re.I,
    )
    if not match:
        return None
    cleaned = re.split(r"[,.;\n]|\b(?:qty|quantity|budget|price|cost|delivery|for|in)\b", match.group(1), maxsplit=1, flags=re.I)[0].strip()
    return cleaned if len(cleaned) >= 2 else None


_CATALOGUE_CACHE: dict[str, Any] = {"items": None, "expires_at": 0.0}
_CATALOGUE_CACHE_TTL_SECONDS = 60.0


def _get_distinct_items(connection) -> list[str]:
    """Fetch distinct catalogue item keys with a short TTL cache for real DB connections."""
    is_real_engine = hasattr(connection, "engine")
    now = time.monotonic()
    if is_real_engine and _CATALOGUE_CACHE["items"] is not None and now < _CATALOGUE_CACHE["expires_at"]:
        return list(_CATALOGUE_CACHE["items"])
    rows = connection.execute(
        text("SELECT DISTINCT item_key FROM public.supplier_offers ORDER BY item_key LIMIT 100")
    ).scalars().all()
    if is_real_engine:
        _CATALOGUE_CACHE["items"] = list(rows)
        _CATALOGUE_CACHE["expires_at"] = now + _CATALOGUE_CACHE_TTL_SECONDS
    return rows


def lookup_db_context(
    connection, draft: IntakeDraft, latest_text: str
) -> tuple[IntakeDbContext, str | None]:
    """Query Postgres inventory and supplier catalogue to ground the intake assistant."""
    distinct_items = _get_distinct_items(connection)

    item_override = _extract_item_switch_phrase(latest_text)
    search_item = item_override or draft.itemName.strip()
    matched_item_key: str | None = None
    suggested_items: list[str] = []
    ambiguous_items: list[str] = []

    if search_item:
        lower_search = search_item.casefold()
        exact_key = next((k for k in distinct_items if k == lower_search), None)
        substring_matches = [k for k in distinct_items if lower_search in k or k in lower_search]
        if exact_key:
            matched_item_key = exact_key
        elif len(substring_matches) == 1:
            matched_item_key = substring_matches[0]
        elif len(substring_matches) >= 2:
            ambiguous_items = [k.title() for k in substring_matches[:4]]
            suggested_items = [k.title() for k in substring_matches[:5]]
        else:
            matched_item_key, suggested_items, ambiguous_items = _score_distinct_items(
                search_item, distinct_items
            )
    else:
        matched_item_key, suggested_items, ambiguous_items = _score_distinct_items(
            latest_text, distinct_items
        )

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
            ambiguous_items=ambiguous_items,
        ),
        matched_item_key,
    )


def _detect_validation_issues(text_value: str) -> list[str]:
    """Identify user-friendly validation errors without mutating the draft."""
    issues: list[str] = []

    bad_qty_patterns = [
        r"\b(?:qty|quantity)\s*(?:to|is|as|of|=|:)?\s*(-?\d+)\b",
        r"(?:^|\s)(-\d+|0)\s+(?:units?|pcs?|pieces?|nos?|laptops?|monitors?|docks?|switches?|chairs?|printers?|workstations?|licenses?|keys?|combos?|desks?|webcams?|ssds?|appliances?|terminals?|shredders?|ups|boxes?|points?)\b",
    ]
    for pattern in bad_qty_patterns:
        for match in re.finditer(pattern, text_value, re.I):
            val = int(match.group(1))
            if val <= 0:
                issues.append("Quantity must be at least 1 unit.")
            elif val > _MAX_DRAFT_QUANTITY:
                issues.append(f"Quantity cannot exceed {_MAX_DRAFT_QUANTITY:,} units in one request.")

    # Check positive standalone oversized quantity too
    for match in re.finditer(r"(?<!-)\b(\d{6,9})\s+(?:units?|pcs?|pieces?|laptops?|monitors?|docks?|switches?)\b", text_value, re.I):
        if int(match.group(1)) > _MAX_DRAFT_QUANTITY:
            issues.append(f"Quantity cannot exceed {_MAX_DRAFT_QUANTITY:,} units in one request.")

    bad_price_patterns = [
        r"\b(?:budget|price|cost)\s*(?:to|is|as|of|at|=|:)?\s*(?:₹|rs\.?|inr|\$)?\s*(-\d+(?:\.\d+)?|0(?:\.0+)?)\b",
        r"(?:₹|\$)\s*(-\d+(?:\.\d+)?|0(?:\.0+)?)\b",
    ]
    for pattern in bad_price_patterns:
        if re.search(pattern, text_value, re.I):
            issues.append("Target unit budget must be greater than zero.")
            break

    bad_days = re.search(r"\bin\s+(-\d+|0)\s+days?\b", text_value, re.I)
    if bad_days:
        issues.append("Delivery timeline must be at least 1 day from today.")

    date_candidates = re.findall(
        r"\b(20\d{2}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]20\d{2}|\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}|[A-Za-z]{3,9}\s+\d{1,2},?\s+20\d{2})\b",
        text_value,
    )
    for raw_date in date_candidates:
        parsed_d = _parse_flexible_date(raw_date)
        if parsed_d is None:
            issues.append(f"'{raw_date}' is not a valid calendar date (try YYYY-MM-DD or DD-MM-YYYY).")
        elif parsed_d < date.today():
            issues.append(f"Target delivery date ({parsed_d.isoformat()}) cannot be in the past.")

    # Deduplicate while preserving order
    return list(dict.fromkeys(issues))


def _fallback_extract(
    text_value: str,
    draft: IntakeDraft,
    matched_item: str | None,
    *,
    item_override: str | None = None,
    ambiguous: bool = False,
) -> IntakeDraft:
    data = draft.model_dump()
    if item_override:
        if ambiguous and not matched_item:
            data["itemName"] = ""
            data["title"] = ""
            data["description"] = ""
        else:
            new_item = matched_item.title() if matched_item else item_override.title()
            if data["itemName"] and new_item.casefold() != data["itemName"].casefold():
                data["title"] = ""
                data["description"] = ""
            data["itemName"] = new_item
    elif not data["itemName"] and matched_item and not ambiguous:
        data["itemName"] = matched_item.title()

    qty_match = None
    for candidate in re.finditer(
        r"(?<!-)(?<!₹)(?<!\$)\b(\d{1,5})\s+(?:[a-z0-9\-\.&]+\s+){0,4}(?:units?|pcs?|pieces?|nos?|laptops?|monitors?|docks?|switches?|chairs?|printers?|workstations?|licenses?|keys?|combos?|desks?|webcams?|ssds?|appliances?|terminals?|shredders?|ups|multimeters?|oscilloscopes?|boxes?|points?)\b",
        text_value,
        re.I,
    ):
        prefix = text_value[max(0, candidate.start() - 28) : candidate.start()]
        phrase = candidate.group(0)
        if re.search(
            r"(?:₹|rs\.?|inr|usd|\$|budget|price|cost|ceiling)\s*(?:is|of|at|to)?\s*[:\-]?\s*$",
            prefix,
            re.I,
        ):
            continue
        if re.search(r"\b(?:per|a)\s+unit\b", phrase, re.I):
            continue
        qty_match = candidate
        break
    if not qty_match:
        qty_match = re.search(
            r"\b(?:change|update|make|set|revise)\s+(?:the\s+)?(?:qty|quantity)\s*(?:to|as|=|:)?\s*(?<!-)(\d{1,5})\b",
            text_value,
            re.I,
        )
    if not qty_match:
        qty_match = re.search(r"\b(?:qty|quantity)\s*(?:is|to|=|:)\s*(?<!-)(\d{1,5})\b", text_value, re.I)
    if not qty_match and not data["quantity"]:
        qty_match = re.search(r"\b(?:need|want|procure|buy|order)\s*[:\s]*(?<!-)(\d{1,5})\b", text_value, re.I)
    if not qty_match and not data["quantity"] and re.fullmatch(r"\s*\d{1,4}\s*", text_value):
        qty_match = re.search(r"(\d{1,4})", text_value)
    if qty_match:
        qty = int(qty_match.group(1))
        if 1 <= qty <= _MAX_DRAFT_QUANTITY:
            if data["quantity"] and qty != data["quantity"] and data["title"] == f"{data['quantity']}x {data['itemName']}"[:240]:
                data["title"] = ""
                data["description"] = ""
            data["quantity"] = qty

    price_match = re.search(
        r"(?:₹|rs\.?|inr|usd|\$|budget|price|cost|around|max|ceiling|under)\s*(?:is|of|at|to)?\s*[:\-]?\s*(?:₹|rs\.?|inr|\$)?\s*(?<!-)([0-9,]+(?:\.[0-9]{1,2})?)\s*(k)?\b",
        text_value,
        re.I,
    )
    if not price_match:
        price_match = re.search(
            r"(?<!-)\b([0-9,]+(?:\.[0-9]{1,2})?)\s*(k)?\s*(?:₹|rs\.?|inr|usd|rupees|/\s*unit|per\s+unit)\b",
            text_value,
            re.I,
        )
    if not price_match and data["quantity"] and not data["estimatedUnitPrice"]:
        price_match = re.fullmatch(r"\s*(?<!-)([0-9,]+(?:\.[0-9]{1,2})?)\s*(k)?\s*", text_value, re.I)
    if price_match:
        raw_num = price_match.group(1).replace(",", "")
        parsed_price = _parse_bounded_price(raw_num, thousands=bool(price_match.group(2)))
        if parsed_price is not None and parsed_price > 0:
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
        if parsed_d and parsed_d >= date.today():
            data["requiredDeliveryDate"] = parsed_d
    else:
        days_match = re.search(r"\bin\s+(?<!-)(\d{1,3})\s+days?\b", text_value, re.I)
        if days_match and int(days_match.group(1)) >= 1:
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
        "You are ProcurePilot's conversational Indian procurement specialist. "
        "Help the user draft a purchase request naturally, concisely, and professionally in plain business language "
        "(never mention technical database column names like itemName, estimatedUnitPrice, requestedBy, requiredDeliveryDate, or inventory_match). "
        "Extract multiple details from a single message when given, retain all already-populated fields from current_draft, "
        "and apply explicit user corrections cleanly when asked. "
        "If missing information remains, ask only 1 or 2 related questions at a time in logical order "
        "(first clarify ambiguous item/specs & quantity; then target unit budget & target delivery date; finally requester name) "
        "— never dump a robotic checklist of all missing fields and never re-ask already known details. "
        "Department and delivery location are optional context; never ask the user for either, and retain them only if volunteered. "
        "Inventory is location-specific: mention a warehouse stock count ONLY when inventory_match is present for the requested city. "
        "If inventory_match is absent, NEVER claim stock is zero, out of stock, or mention another city's warehouse. "
        "Catalogue offer counts are item-level matches only — never claim vendor quotes meet unverified specs or deadlines, and never invent prices, vendors, or specs. "
        f"Preferred exact catalogue item name when unambiguous: {matched_item.title() if matched_item else 'N/A'}. "
        f"Ambiguous catalogue matches needing clarification: {db_context.ambiguous_items}. "
        f"Allowed categories: {ALLOWED_CATEGORIES}. "
        f"Today's date is {date.today().isoformat()}. Default currency is INR. "
        "Omit unknown fields or keep current_draft values; NEVER return placeholder strings for dates. "
        "Return strict JSON with keys: "
        "'draft' (object with: title, itemName, category, description, justification, "
        "quantity (integer or null), estimatedUnitPrice (number or null), currency (3-letter code), "
        "department, requestedBy, requiredDeliveryDate (YYYY-MM-DD or null), deliveryLocation, specifications (list of strings)) and "
        "'reply' (concise 1-3 sentence business-friendly specialist response asking at most 1-2 related missing questions)."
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
        with urlopen(req, timeout=8) as resp:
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


_FORBIDDEN_TECH_TERMS = (
    "estimatedunitprice",
    "requireddeliverydate",
    "requestedby",
    "itemname",
    "deliverylocation",
    "inventory_match",
    "db_context",
    "traceback",
    "sqlalchemy",
)


def _compute_estimated_total(draft: IntakeDraft) -> Decimal | None:
    if draft.quantity and draft.estimatedUnitPrice and draft.quantity > 0 and draft.estimatedUnitPrice > 0:
        return (Decimal(draft.quantity) * draft.estimatedUnitPrice).quantize(Decimal("0.01"))
    return None


def _is_safe_ai_reply(
    reply: str, draft: IntakeDraft, db_context: IntakeDbContext
) -> bool:
    """Validate an LLM-generated reply against grounding, city-stock, and style guardrails."""
    text_out = (reply or "").strip()
    if not text_out or len(text_out) > 700:
        return False
    lowered = text_out.casefold()
    if any(term in lowered for term in _FORBIDDEN_TECH_TERMS):
        return False
    if not draft.department and "department" in lowered:
        return False

    checked_city = (db_context.inventory_checked_location or "").casefold()
    allowed_cities = {checked_city} if checked_city else set()
    if "bengaluru" in allowed_cities:
        allowed_cities.add("bangalore")
    if "gurugram" in allowed_cities:
        allowed_cities.add("gurgaon")
    for city in INDIAN_CITIES:
        if re.search(rf"\b{re.escape(city)}\b", text_out, re.I) and city.casefold() not in allowed_cities:
            return False

    if db_context.inventory_match is None and re.search(
        r"\b(?:0|zero|no|out\s+of|\d+)\s+(?:free\s+|available\s+)?(?:units?\s+in\s+|stock|inventory)\b|\b(?:zero|no)\s+stock\b",
        text_out,
        re.I,
    ):
        return False
    return True


def _format_currency_compact(amount: Decimal | float | None, currency: str) -> str:
    if amount is None:
        return ""
    prefix = "₹" if currency == "INR" else f"{currency} "
    return f"{prefix}{float(amount):,.0f}"


def _build_specialist_reply(
    previous_draft: IntakeDraft,
    draft: IntakeDraft,
    db_context: IntakeDbContext,
    missing: list[str],
    *,
    validation_issues: list[str] | None = None,
    clarification_needed: bool = False,
) -> str:
    """Craft a concise, natural, 1-2-question specialist response grounded in verified facts."""
    parts: list[str] = []

    if validation_issues:
        parts.append(" ".join(validation_issues))

    if clarification_needed and db_context.ambiguous_items:
        options = ", ".join(db_context.ambiguous_items[:4])
        if draft.quantity and not previous_draft.quantity:
            parts.append(f"Got the quantity ({draft.quantity} units).")
        parts.append(f"I found a few matching items in our catalogue — which one fits best: {options}?")
        return " ".join(parts)

    updates: list[str] = []
    if draft.itemName and draft.itemName != previous_draft.itemName:
        spec_note = f" ({', '.join(draft.specifications[:2])})" if draft.specifications else ""
        if draft.quantity and draft.quantity != previous_draft.quantity:
            updates.append(f"{draft.quantity} {draft.itemName}{spec_note}")
        else:
            updates.append(f"{draft.itemName}{spec_note}")
    elif draft.quantity and draft.quantity != previous_draft.quantity:
        action = "updated quantity to" if previous_draft.quantity else "got"
        suffix = f" of {draft.itemName}" if draft.itemName and not previous_draft.itemName else ""
        updates.append(f"{action} {draft.quantity} units{suffix}")
    elif draft.specifications and draft.specifications != previous_draft.specifications:
        updates.append(f"added specifications ({', '.join(draft.specifications)})")

    if draft.estimatedUnitPrice and draft.estimatedUnitPrice != previous_draft.estimatedUnitPrice:
        action = "updated unit budget to" if previous_draft.estimatedUnitPrice else "budget ceiling of"
        updates.append(f"{action} {_format_currency_compact(draft.estimatedUnitPrice, draft.currency)}/unit")
    if draft.requiredDeliveryDate and draft.requiredDeliveryDate != previous_draft.requiredDeliveryDate:
        action = "moved delivery date to" if previous_draft.requiredDeliveryDate else "delivery by"
        updates.append(f"{action} {draft.requiredDeliveryDate.isoformat()}")
    if draft.requestedBy and draft.requestedBy != previous_draft.requestedBy:
        updates.append(f"listed {draft.requestedBy} as requester")

    if updates:
        if len(updates) == 1:
            parts.append(f"Got it — {updates[0]}.")
        else:
            parts.append(f"Noted — {', '.join(updates)}.")
    elif draft.itemName and draft.quantity and not validation_issues and not missing:
        parts.append(f"All set for {draft.quantity} {draft.itemName}.")

    newly_matched_item = bool(draft.itemName and draft.itemName != previous_draft.itemName)
    if newly_matched_item or (not previous_draft.itemName and draft.itemName):
        if db_context.inventory_match:
            inv = db_context.inventory_match
            parts.append(
                f"Warehouse stock check ({inv['storageLocation']}) shows {inv['freeQuantity']} available units."
            )
        if db_context.matching_offers_count > 0:
            vendor_phrase = (
                f" across {db_context.active_vendors_count} active suppliers"
                if db_context.active_vendors_count > 0
                else ""
            )
            parts.append(
                f"Our Indian supplier catalogue has {db_context.matching_offers_count} offers{vendor_phrase} ready to compare."
            )
    elif not draft.itemName and db_context.suggested_items and not missing:
        parts.append("Matching items in our catalogue: " + ", ".join(db_context.suggested_items[:4]) + ".")

    if not missing:
        total = _compute_estimated_total(draft)
        total_note = (
            f" (estimated total {_format_currency_compact(total, draft.currency)})"
            if total is not None
            else ""
        )
        parts.append(
            f"Your purchase brief{total_note} is ready — please review the summary and confirm when you'd like me to launch the procurement agents."
        )
        return " ".join(parts)

    core_missing = [
        f
        for f in missing
        if f in ("itemName", "quantity", "estimatedUnitPrice", "requiredDeliveryDate", "requestedBy")
    ]
    if "itemName" in core_missing and "quantity" in core_missing:
        if db_context.suggested_items and not validation_issues:
            parts.append(
                "What item are you looking to procure, and how many units do you need? "
                f"(Popular catalogue items: {', '.join(db_context.suggested_items[:3])}.)"
            )
        else:
            parts.append("What item are you looking to procure, and how many units do you need?")
    elif "itemName" in core_missing:
        if db_context.suggested_items:
            parts.append(
                f"Which item should I list for those {draft.quantity} units? "
                f"(For example: {', '.join(db_context.suggested_items[:3])}.)"
            )
        else:
            parts.append(f"Which item do you need {draft.quantity} units of?")
    elif "quantity" in core_missing:
        if "estimatedUnitPrice" in core_missing:
            parts.append(
                f"How many units of {draft.itemName} do you need, and what is your target unit budget?"
            )
        else:
            parts.append(f"How many units of {draft.itemName} do you need?")
    elif "estimatedUnitPrice" in core_missing and "requiredDeliveryDate" in core_missing:
        parts.append(
            "What is your target unit budget ceiling, and by when do you need delivery?"
        )
    elif "estimatedUnitPrice" in core_missing:
        parts.append(f"What is your target unit budget ceiling ({draft.currency}) per unit?")
    elif "requiredDeliveryDate" in core_missing:
        if "requestedBy" in core_missing:
            parts.append("When do you need these delivered, and whose name should I list as the requester?")
        else:
            parts.append("What is your target delivery date?")
    elif "requestedBy" in core_missing:
        parts.append("Almost ready — whose name should I list as the requester?")
    else:
        labels = [REQUIRED_LABELS.get(f, f) for f in missing[:2]]
        parts.append("Could you share " + " and ".join(labels) + "?")

    return " ".join(parts)


def _build_quick_replies(
    draft: IntakeDraft,
    db_context: IntakeDbContext,
    missing: list[str],
    stage: str,
    *,
    clarification_needed: bool = False,
) -> list[str]:
    """Generate contextual clickable chips suited to the current conversation step."""
    if clarification_needed and db_context.ambiguous_items:
        return [item[:48] for item in db_context.ambiguous_items[:4]]

    if stage == "confirming":
        return [
            "Confirm & launch",
            "Change quantity",
            "Update unit budget",
            "Edit delivery date",
        ]
    if stage == "confirmed":
        return []

    chips: list[str] = []
    if "itemName" in missing:
        return [item[:48] for item in db_context.suggested_items[:4]]

    if "quantity" in missing:
        chips.extend(["5 units", "10 units", "25 units", "50 units"])
    elif "estimatedUnitPrice" in missing and "requiredDeliveryDate" in missing:
        chips.extend(["Delivery in 14 days", "Delivery in 30 days"])
        if not draft.specifications and db_context.available_specs:
            chips.append(f"With {db_context.available_specs[0][:34]}")
    elif "requiredDeliveryDate" in missing:
        next_week = (date.today() + timedelta(days=10)).isoformat()
        next_month = (date.today() + timedelta(days=30)).isoformat()
        chips.extend(["Delivery in 10 days", "Delivery in 15 days", f"Delivery {next_month}", f"Delivery {next_week}"])
    elif "estimatedUnitPrice" in missing:
        if not draft.specifications and db_context.available_specs:
            chips.extend([f"Spec: {s[:36]}" for s in db_context.available_specs[:2]])
        chips.append("Change quantity")

    if len(chips) < 3 and not draft.specifications and db_context.available_specs and "quantity" not in missing:
        for spec in db_context.available_specs[:2]:
            candidate = f"Spec: {spec[:36]}"
            if candidate not in chips:
                chips.append(candidate)

    return chips[:4]


_GREETING_RE = re.compile(
    r"^\s*(?:hi+|hello+|hey+|namaste|good\s+(?:morning|afternoon|evening)|how\s+are\s+you|thanks|thank\s+you|thx|bye|yo|sup)[!.,?\s]*$",
    re.I,
)
_PROCESS_HELP_RE = re.compile(
    r"\b(?:how\s+(?:does|do|to|this)|what\s+can\s+you|help|guide|process|workflow|steps|approval|what\s+details|what\s+do\s+you\s+need|who\s+are\s+you|explain)\b",
    re.I,
)
_CATALOGUE_BROWSE_RE = re.compile(
    r"\b(?:catalogue|catalog|what\s+items|which\s+items|available\s+(?:items|products|stock)|what\s+(?:do\s+you\s+have|vendors?|products?)|list\s+(?:items|products)|show\s+(?:items|catalogue))\b",
    re.I,
)
_INTAKE_SIGNAL_RE = re.compile(
    r"\d|₹|\$|\b(?:need|want|procure|buy|order|qty|quantity|budget|price|cost|delivery|deadline|requested\s+by|my\s+name\s+is|change|update|make|switch|confirm|submit)\b",
    re.I,
)


def _try_fast_generic_reply(
    connection,
    draft: IntakeDraft,
    latest_user: str,
    emit: Any,
) -> IntakeChatResponse | None:
    """Handle greetings, process questions, and catalogue browsing instantaneously."""
    text_value = (latest_user or "").strip()
    if not text_value or _city_in_text(text_value):
        return None
    if _INTAKE_SIGNAL_RE.search(text_value) and not _PROCESS_HELP_RE.search(text_value) and not _CATALOGUE_BROWSE_RE.search(text_value):
        return None

    missing = _missing_fields(draft)
    estimated_total = _compute_estimated_total(draft)
    stage = "confirming" if not missing else "gathering"

    if _GREETING_RE.match(text_value):
        emit({"type": "status", "message": "Replying…"})
        if not draft.itemName:
            reply = (
                "Hello! I'm your ProcurePilot intake specialist. "
                "Tell me what item and quantity your team needs, and I'll check our catalogue and prepare your purchase brief."
            )
            chips = [
                "10 Business Laptops",
                "6 Office Monitor 27-inch",
                "8 USB-C 65W Docks",
                "What items are available?",
            ]
        else:
            reply = _build_specialist_reply(draft, draft, IntakeDbContext(), missing)
            chips = _build_quick_replies(draft, IntakeDbContext(), missing, stage)
        return IntakeChatResponse(
            reply=reply,
            stage=stage,
            draft=draft,
            missing_fields=missing,
            db_context=IntakeDbContext(),
            final_prompt=build_final_prompt(draft, IntakeDbContext()) if not missing else None,
            ready_to_submit=not missing,
            quick_replies=chips,
            estimated_total=estimated_total,
            currency=draft.currency or "INR",
        )

    if _CATALOGUE_BROWSE_RE.search(text_value) and not _extract_item_switch_phrase(text_value):
        emit({"type": "status", "message": "Loading Indian supplier catalogue…"})
        distinct_items = _get_distinct_items(connection)
        suggested = [str(k).title() for k in distinct_items[:6]]
        ctx = IntakeDbContext(suggested_items=suggested)
        emit({"type": "db_context", "db_context": ctx.model_dump(mode="json")})
        items_text = ", ".join(suggested[:5]) if suggested else "IT hardware, networking, and workplace items"
        reply = (
            f"Items currently in our Indian supplier catalogue include {items_text}. "
            "Pick one below or tell me the item and quantity you need."
        )
        return IntakeChatResponse(
            reply=reply,
            stage=stage,
            draft=draft,
            missing_fields=missing,
            db_context=ctx,
            final_prompt=build_final_prompt(draft, ctx) if not missing else None,
            ready_to_submit=not missing,
            quick_replies=[s[:48] for s in suggested[:4]] if suggested else [],
            estimated_total=estimated_total,
            currency=draft.currency or "INR",
        )

    if _PROCESS_HELP_RE.search(text_value):
        emit({"type": "status", "message": "Replying…"})
        reply = (
            "I help you draft a complete purchase request in plain language — share the item, quantity, target unit budget, delivery date, and your name (all at once or step by step). "
            "Before creating the request, you'll review and confirm an editable summary, then our Vendor Research, Finance, and Compliance specialists evaluate options for final approval."
        )
        chips = (
            ["What items are available?", "10 Business Laptops", "6 Office Monitor 27-inch"]
            if not draft.itemName
            else _build_quick_replies(draft, IntakeDbContext(), missing, stage)
        )
        return IntakeChatResponse(
            reply=reply,
            stage=stage,
            draft=draft,
            missing_fields=missing,
            db_context=IntakeDbContext(),
            final_prompt=build_final_prompt(draft, IntakeDbContext()) if not missing else None,
            ready_to_submit=not missing,
            quick_replies=chips,
            estimated_total=estimated_total,
            currency=draft.currency or "INR",
        )

    return None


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
    item_override = _extract_item_switch_phrase(latest_user)
    validation_issues = _detect_validation_issues(latest_user)

    with logfire.span("procurement.intake_chat", messages_count=len(payload.messages)) as span:
        fast_response = _try_fast_generic_reply(connection, payload.draft, latest_user, emit)
        if fast_response is not None:
            span.set_attribute("stage", fast_response.stage)
            span.set_attribute("fast_path", True)
            return fast_response

        prior_missing = _missing_fields(payload.draft)
        was_ready_before = len(prior_missing) == 0
        if was_ready_before and _is_confirmation(latest_user):
            emit({"type": "status", "message": "Finalizing confirmed request…"})
            db_context, _ = lookup_db_context(connection, payload.draft, latest_user)
            final_prompt = build_final_prompt(payload.draft, db_context)
            span.set_attribute("stage", "confirmed")
            return IntakeChatResponse(
                reply="Confirmed! Your purchase request is created and the procurement specialists are starting their evaluation.",
                stage="confirmed",
                draft=payload.draft,
                missing_fields=[],
                db_context=db_context,
                final_prompt=final_prompt,
                ready_to_submit=True,
                quick_replies=[],
                clarification_needed=False,
                ambiguous_items=[],
                validation_issues=[],
                estimated_total=_compute_estimated_total(payload.draft),
                currency=payload.draft.currency or "INR",
            )

        needs_item_lookup = bool(
            not payload.draft.itemName or item_override is not None or _city_in_text(latest_user)
        )
        if needs_item_lookup:
            emit({"type": "status", "message": "Checking stock & Indian supplier catalogue…"})
        else:
            emit({"type": "status", "message": "Updating your draft…"})

        db_context, matched_item = lookup_db_context(connection, payload.draft, latest_user)
        emit({"type": "db_context", "db_context": db_context.model_dump(mode="json")})
        emit({"type": "status", "message": "Preparing response…"})

        clarification_needed = bool(
            db_context.ambiguous_items
            and matched_item is None
            and (not payload.draft.itemName or item_override is not None)
        )

        gemini_out = _call_gemini_intake(
            [m.model_dump() for m in payload.messages],
            payload.draft,
            db_context,
            matched_item,
            settings,
        )
        ai_reply = ""
        if gemini_out is not None:
            updated_draft, ai_reply = gemini_out
            updated_draft = _clear_unstated_core_fields(payload.draft, updated_draft, latest_user)
            if clarification_needed and not item_override and not payload.draft.itemName:
                updated_draft = updated_draft.model_copy(update={"itemName": ""})
            updated_draft = _fallback_extract(
                latest_user,
                updated_draft,
                matched_item,
                item_override=item_override,
                ambiguous=clarification_needed,
            )
        else:
            updated_draft = _fallback_extract(
                latest_user,
                payload.draft,
                matched_item,
                item_override=item_override,
                ambiguous=clarification_needed,
            )

        # Reject invalid negative/zero/past values back to prior valid draft state
        if validation_issues:
            revert_patch: dict[str, Any] = {}
            if any("Quantity" in issue for issue in validation_issues):
                revert_patch["quantity"] = payload.draft.quantity
            if any("budget" in issue.casefold() for issue in validation_issues):
                revert_patch["estimatedUnitPrice"] = payload.draft.estimatedUnitPrice
            if any("date" in issue.casefold() or "timeline" in issue.casefold() for issue in validation_issues):
                revert_patch["requiredDeliveryDate"] = payload.draft.requiredDeliveryDate
            if revert_patch:
                updated_draft = updated_draft.model_copy(update=revert_patch)

        # Re-query when the extracted item or city differs from the initial lookup.
        if (
            not clarification_needed
            and (
                updated_draft.itemName.strip().casefold() != payload.draft.itemName.strip().casefold()
                or updated_draft.deliveryLocation.strip().casefold()
                != (db_context.inventory_checked_location or "").casefold()
            )
        ):
            db_context, matched_item = lookup_db_context(connection, updated_draft, latest_user)
            emit({"type": "db_context", "db_context": db_context.model_dump(mode="json")})

        if matched_item and (
            not updated_draft.itemName
            or matched_item in updated_draft.itemName.casefold()
            or item_override is not None
        ):
            updated_draft = updated_draft.model_copy(update={"itemName": matched_item.title()})

        if (
            not updated_draft.category or updated_draft.category == "Other"
        ) and any(
            k in (updated_draft.itemName or "").lower()
            for k in ("laptop", "monitor", "dock", "switch", "workstation", "server", "ssd")
        ):
            cat = "Cloud & Networking" if "switch" in updated_draft.itemName.lower() else "IT Infrastructure"
            updated_draft = updated_draft.model_copy(update={"category": cat})

        updated_draft = _auto_fill_prose(updated_draft)
        missing = _missing_fields(updated_draft)
        estimated_total = _compute_estimated_total(updated_draft)

        if missing or clarification_needed or validation_issues:
            use_ai = (
                bool(ai_reply)
                and not clarification_needed
                and not validation_issues
                and _is_safe_ai_reply(ai_reply, updated_draft, db_context)
            )
            reply = (
                ai_reply
                if use_ai
                else _build_specialist_reply(
                    payload.draft,
                    updated_draft,
                    db_context,
                    missing,
                    validation_issues=validation_issues,
                    clarification_needed=clarification_needed,
                )
            )
            quick_replies = _build_quick_replies(
                updated_draft,
                db_context,
                missing,
                "gathering",
                clarification_needed=clarification_needed,
            )
            span.set_attribute("stage", "gathering")
            return IntakeChatResponse(
                reply=reply,
                stage="gathering",
                draft=updated_draft,
                missing_fields=missing,
                db_context=db_context,
                final_prompt=None,
                ready_to_submit=False,
                quick_replies=quick_replies,
                clarification_needed=clarification_needed,
                ambiguous_items=db_context.ambiguous_items if clarification_needed else [],
                validation_issues=validation_issues,
                estimated_total=estimated_total,
                currency=updated_draft.currency or "INR",
            )

        final_prompt = build_final_prompt(updated_draft, db_context)
        prior_missing = _missing_fields(payload.draft)
        was_ready_before = len(prior_missing) == 0
        if was_ready_before and _is_confirmation(latest_user):
            span.set_attribute("stage", "confirmed")
            return IntakeChatResponse(
                reply="Confirmed! Your purchase request is created and the procurement specialists are starting their evaluation.",
                stage="confirmed",
                draft=updated_draft,
                missing_fields=[],
                db_context=db_context,
                final_prompt=final_prompt,
                ready_to_submit=True,
                quick_replies=[],
                clarification_needed=False,
                ambiguous_items=[],
                validation_issues=[],
                estimated_total=estimated_total,
                currency=updated_draft.currency or "INR",
            )

        use_ai_confirm = bool(ai_reply) and _is_safe_ai_reply(ai_reply, updated_draft, db_context)
        confirm_reply = (
            ai_reply
            if use_ai_confirm
            else _build_specialist_reply(
                payload.draft,
                updated_draft,
                db_context,
                [],
            )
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
            quick_replies=_build_quick_replies(updated_draft, db_context, [], "confirming"),
            clarification_needed=False,
            ambiguous_items=[],
            validation_issues=[],
            estimated_total=estimated_total,
            currency=updated_draft.currency or "INR",
        )
