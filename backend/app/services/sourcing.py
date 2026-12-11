"""Discover evidenced supplier quotes and identify precisely what a reviewer must supply."""
from datetime import date
from decimal import Decimal
import re

import logfire

from app.core.tracing import current_correlation_id
from sqlalchemy import text

from app.schemas.sourcing import Candidate, OfferTerms
from app.services.catalogue import REQUIRED_TERMS

NATIONWIDE_LOCATIONS = {"pan-india", "all india", "india"}
MAX_SPECIALIST_CANDIDATES = 20
MAX_PENDING_CANDIDATES = 10


def _tokens(value: str) -> list[str]:
    return [tok for tok in re.findall(r"[a-z0-9]+", value.casefold()) if len(tok) >= 2]


def _item_matches(requested_item: str, offer_item: str, specs: str | None) -> bool:
    req_norm = requested_item.strip().casefold()
    off_norm = offer_item.strip().casefold()
    if req_norm == off_norm or req_norm in off_norm or off_norm in req_norm:
        return True
    req_tokens = _tokens(requested_item)
    if not req_tokens:
        return False
    haystack = set(_tokens(f"{offer_item} {specs or ''}"))
    return all(tok in haystack for tok in req_tokens)


def _landed_cost(terms: OfferTerms, quantity: int, stated: Decimal | None = None) -> Decimal:
    if stated is not None:
        return stated
    if terms.unitPrice is None:
        return Decimal("999999999.00")
    qty = quantity if terms.pricingMode == "per_unit" else (terms.quantity or quantity)
    subtotal = Decimal(qty) * terms.unitPrice
    if terms.pricingMode == "per_unit" and terms.taxRatePercent is not None:
        tax = (subtotal * terms.taxRatePercent / Decimal("100")).quantize(Decimal("0.01"))
    else:
        tax = terms.tax or Decimal("0.00")
    shipping = terms.shipping or Decimal("0.00")
    return subtotal + tax + shipping


def inspect_candidate(candidate, request, quantity, today, allow_partial_stock: bool = False):
    terms = candidate.terms
    if terms.pricingMode == "per_unit":
        required_keys = [
            key
            for key in REQUIRED_TERMS
            if key not in {"quantity", "tax"}
        ]
        missing = [key for key in required_keys if getattr(terms, key) in (None, "")]
        if terms.tax is None and terms.taxRatePercent is None:
            missing.append("tax")
    else:
        missing = [key for key in REQUIRED_TERMS if getattr(terms, key) in (None, "")]

    reasons = []
    if terms.validUntil and terms.validUntil < today:
        missing.append("validUntil")
        reasons.append("Quote expired")

    effective_qty = (
        min(quantity, terms.stock)
        if allow_partial_stock and terms.stock is not None and 0 < terms.stock < quantity
        else quantity
    )
    if terms.pricingMode == "per_unit":
        if terms.minQuantity is not None and effective_qty < terms.minQuantity:
            missing.append("quantity")
            reasons.append(f"Minimum order quantity is {terms.minQuantity}")
    elif terms.quantity is not None and terms.quantity != effective_qty:
        missing.extend(["quantity", "tax", "shipping"])
        reasons.append(f"Need terms for {effective_qty} units")

    if terms.stock is not None and terms.stock < quantity:
        can_use_partial = (
            allow_partial_stock
            and terms.stock > 0
            and (terms.pricingMode == "per_unit" or terms.quantity == terms.stock)
        )
        if not can_use_partial:
            missing.append("stock")
            reasons.append("Insufficient confirmed supplier stock")
    if terms.currency and terms.currency != request["currency"]:
        missing.extend(["currency", "unitPrice", "tax", "shipping"])
        reasons.append("Currency mismatch")

    deadline = date.fromisoformat(str(request["requiredDeliveryDate"]))
    if terms.deliveryDays is not None and terms.deliveryDays > (deadline - today).days:
        missing.append("deliveryDays")
        reasons.append("Cannot meet the delivery deadline")

    location = request.get("deliveryLocation", "").strip().casefold()
    offer_location = (terms.location or "").strip().casefold()
    if location and offer_location not in NATIONWIDE_LOCATIONS and offer_location != location:
        missing.append("location")
        reasons.append("Delivery scope needs confirmation")

    description = (candidate.item + " " + (terms.specifications or "")).casefold()
    specs = request.get("specifications", [])
    if isinstance(specs, str):
        specs = [part.strip() for part in specs.split(",") if part.strip()]
    if any(spec.casefold() not in description for spec in specs):
        missing.append("specifications")
        reasons.append("Specifications need confirmation")

    candidate.missing = list(dict.fromkeys(missing))
    candidate.reason = ". ".join(reasons) or (
        "Incomplete supplier terms"
        if missing
        else "Current supplier confirmation required"
        if not candidate.verified
        else ""
    )
    return not candidate.missing and candidate.verified


def discover(connection, request, quantity):
    item = request["itemName"].strip()
    with logfire.span(
        "sourcing.discover",
        correlation_id=current_correlation_id() or "",
        item_present=bool(item),
    ) as span:
        result = _discover_impl(connection, request, quantity, item)
        span.set_attribute("shortlisted_count", len(result[0]))
        span.set_attribute("pending_count", len(result[1]))
        span.set_attribute("total_matched", result[5])
        return result


def _discover_impl(connection, request, quantity, item):
    item_tokens = _tokens(item)
    primary_kw = max(item_tokens, key=len) if item_tokens else item.lower()
    params = {
        "item": item,
        "item_like": f"%{item.lower()}%",
        "kw_like": f"%{primary_kw}%",
        "request": request["requestId"],
        "category": request["category"],
    }

    candidates = []

    def add(key, row, terms, verified, offer_item=None):
        candidates.append(
            Candidate(
                key=key,
                vendor_id=row["vendor_id"],
                vendor_name=row["company_name"],
                item=offer_item or item,
                terms=terms,
                verified=verified,
            )
        )

    quoted = connection.execute(
        text(
            """
            SELECT DISTINCT ON (q.vendor_id) q.*, v.company_name, v.status AS vendor_status,
                   v.total_orders, v.reliability_score, v.payload AS vendor_payload
            FROM public.supplier_quotes q
            JOIN public.vendors v USING (vendor_id)
            WHERE request_id=:request
            ORDER BY q.vendor_id, q.created_at DESC, q.quote_id DESC
            """
        ),
        params,
    ).mappings().all()

    totals = {}
    suppressed = set()
    statuses = {}
    vendor_perf = {}

    def record_vendor_meta(row):
        vid = row["vendor_id"]
        if "vendor_status" in row:
            statuses[vid] = row["vendor_status"]
        elif "status" in row:
            statuses[vid] = row["status"]
        v_payload = (
            row["vendor_payload"]
            if "vendor_payload" in row and row["vendor_payload"] is not None
            else (row.get("payload") or {})
        )
        total_orders = int(row.get("total_orders") or 0)
        if total_orders > 0:
            successful = v_payload.get("successfulDeliveries")
            if successful is None and row.get("reliability_score") is not None:
                successful = round(float(row["reliability_score"]) * total_orders / 100.0)
            if successful is not None:
                successful_int = max(0, min(total_orders, int(successful)))
                vendor_perf[vid] = {
                    "completed_orders": total_orders,
                    "on_time_deliveries": successful_int,
                    "late_deliveries": max(0, total_orders - successful_int),
                    "evidence_reference": f"vendor-ledger:{vid}",
                }

    for row in quoted:
        record_vendor_meta(row)
        if row["status"].casefold() in {"rejected", "flagged", "superseded"}:
            suppressed.add(row["vendor_id"])
            continue
        values = row["payload"]
        terms = OfferTerms(
            unitPrice=row["unit_price"],
            quantity=row["quantity"],
            stock=values.get("confirmedStock", row["quantity"]),
            tax=row["tax_amount"],
            shipping=row["shipping_amount"],
            deliveryDays=row["delivery_days"],
            validUntil=row["validity_date"],
            currency=row["currency"],
            source=row["evidence_reference"],
            paymentTerms=row["payment_terms"],
            specifications=values.get("specifications") or row["item_name"],
            location=values.get("deliveryLocation"),
            warrantyMonths=row["warranty_months"],
        )
        key = row["quote_id"]
        is_submitted_quote = (
            row["status"].casefold() in {"pending", "verified", "approved"}
            and row["submission_date"] <= date.today()
        )
        add(key, row, terms, is_submitted_quote, offer_item=row["item_name"])
        totals[key] = row["total_amount"]

    offers = connection.execute(
        text(
            """
            SELECT o.id, o.vendor_id, o.item_key, o.terms, o.verified,
                   v.company_name, v.status AS vendor_status,
                   v.total_orders, v.reliability_score, v.payload AS vendor_payload
            FROM public.supplier_offers o
            JOIN public.vendors v USING (vendor_id)
            WHERE o.item_key = lower(:item)
               OR o.item_key ILIKE :item_like
               OR o.item_key ILIKE :kw_like
               OR COALESCE(o.terms->>'specifications', '') ILIKE :item_like
            ORDER BY o.verified DESC,
                     CASE WHEN lower(v.status) IN ('active', 'approved', 'preferred') THEN 0 ELSE 1 END,
                     COALESCE(NULLIF(o.terms->>'unitPrice', '')::numeric, 999999999) ASC,
                     o.updated_at DESC,
                     o.id
            LIMIT 120
            """
        ),
        params,
    ).mappings().all()

    for row in offers:
        record_vendor_meta(row)
        if row["vendor_id"] in suppressed:
            continue
        parsed_terms = OfferTerms.model_validate(row["terms"])
        if not _item_matches(item, row["item_key"], parsed_terms.specifications):
            continue
        add(str(row["id"]), row, parsed_terms, row["verified"], offer_item=row["item_key"])

    if len(candidates) < 2:
        covered = {c.vendor_id for c in candidates}
        fallback_vendors = connection.execute(
            text(
                """
                SELECT v.vendor_id, v.company_name, v.status,
                       v.total_orders, v.reliability_score, v.payload AS vendor_payload
                FROM public.vendors v
                WHERE lower(v.category)=lower(:category)
                  AND lower(v.status) IN ('active', 'approved', 'preferred')
                ORDER BY v.reliability_score DESC NULLS LAST, v.vendor_id
                LIMIT 5
                """
            ),
            params,
        ).mappings().all()
        for vendor in fallback_vendors:
            record_vendor_meta(vendor)
            if vendor["vendor_id"] not in covered:
                add(
                    vendor["vendor_id"],
                    vendor,
                    OfferTerms(quantity=quantity, currency=request["currency"]),
                    False,
                )

    blocked_statuses = {"suspended", "blacklisted", "rejected", "blocked", "inactive"}

    def _effective_qty(c: Candidate) -> int:
        if c.terms.pricingMode == "per_unit":
            if c.terms.stock is not None and 0 < c.terms.stock < quantity:
                return c.terms.stock
            return quantity
        return c.terms.quantity or quantity

    def _unit_landed_cost(c: Candidate) -> Decimal:
        q = max(1, _effective_qty(c))
        return _landed_cost(c.terms, q, totals.get(c.key)) / Decimal(q)

    def _evaluate(cand: Candidate, *, allow_partial_stock: bool) -> bool:
        valid = inspect_candidate(
            cand,
            request,
            quantity,
            date.today(),
            allow_partial_stock=allow_partial_stock,
        )
        if cand.key in totals and not set(item.lower().split()).issubset(cand.item.lower().split()):
            cand.missing.append("specifications")
            cand.reason = "Confirm that the supplier quotes the requested item"
            valid = False
        return valid

    accepted_by_vendor: dict[str, Candidate] = {}
    pending: list[Candidate] = []
    for c in candidates:
        if _evaluate(c, allow_partial_stock=False):
            existing = accepted_by_vendor.get(c.vendor_id)
            if existing is None or _unit_landed_cost(c) < _unit_landed_cost(existing):
                accepted_by_vendor[c.vendor_id] = c
        else:
            pending.append(c)

    has_full_nonblocked = any(
        str(statuses.get(cid, "unknown")).casefold() not in blocked_statuses
        for cid in accepted_by_vendor
    )
    if not has_full_nonblocked and pending:
        merged_by_vendor = dict(accepted_by_vendor)
        partial_pending: list[Candidate] = []
        for c in pending:
            probe = c.model_copy(deep=True)
            if _evaluate(probe, allow_partial_stock=True):
                existing = merged_by_vendor.get(probe.vendor_id)
                if existing is None or _unit_landed_cost(probe) < _unit_landed_cost(existing):
                    merged_by_vendor[probe.vendor_id] = probe
            else:
                partial_pending.append(c)
        combined_nonblocked_stock = sum(
            (quantity if cand.terms.stock is None else cand.terms.stock)
            for cid, cand in merged_by_vendor.items()
            if str(statuses.get(cid, "unknown")).casefold() not in blocked_statuses
        )
        if combined_nonblocked_stock >= quantity:
            accepted_by_vendor = merged_by_vendor
            pending = partial_pending

    def _sort_key(c: Candidate):
        v_status = str(statuses.get(c.vendor_id, "unknown")).casefold()
        active_rank = 0 if v_status in {"active", "approved", "preferred"} else 1
        unit_landed = _unit_landed_cost(c)
        delivery = c.terms.deliveryDays if c.terms.deliveryDays is not None else 9999
        return (active_rank, unit_landed, delivery, c.vendor_name.casefold())

    all_accepted = sorted(accepted_by_vendor.values(), key=_sort_key)
    selected = all_accepted[:MAX_SPECIALIST_CANDIDATES]
    filtered_pending = [c for c in pending if c.vendor_id not in accepted_by_vendor][:MAX_PENDING_CANDIDATES]
    return selected, filtered_pending, statuses, totals, vendor_perf, len(all_accepted)


def quote_values(c, stated=None, requested_quantity=None, performance=None):
    t = c.terms
    if t.pricingMode == "per_unit" and requested_quantity is not None:
        qty = (
            min(requested_quantity, t.stock)
            if (t.stock is not None and 0 < t.stock < requested_quantity)
            else requested_quantity
        )
    else:
        qty = t.quantity or requested_quantity or 1
    subtotal = (Decimal(qty) * t.unitPrice).quantize(Decimal("0.01"))
    if t.pricingMode == "per_unit" and t.taxRatePercent is not None:
        tax = (subtotal * t.taxRatePercent / Decimal("100")).quantize(Decimal("0.01"))
    else:
        tax = t.tax or Decimal("0.00")
    shipping = t.shipping or Decimal("0.00")
    use_stated = stated is not None and (
        t.pricingMode != "per_unit"
        or requested_quantity is None
        or qty == requested_quantity
    )
    computed_total = stated if use_stated else (subtotal + tax + shipping)
    payload = dict(
        vendor_name=c.vendor_name,
        currency=t.currency,
        line_items=[
            dict(
                description=(c.item + " " + (t.specifications or "")).strip(),
                quantity=qty,
                unit_price=t.unitPrice,
                stated_line_total=subtotal,
            )
        ],
        tax_amount=tax,
        shipping_amount=shipping,
        stated_total=computed_total,
        available_stock=t.stock,
        min_order_qty=t.minQuantity or 1,
        payment_terms=t.paymentTerms,
        quote_valid_until=t.validUntil,
        quote_evidence_reference=t.source,
        delivery_days=t.deliveryDays,
        delivery_evidence_reference=t.source,
        warranty_months=t.warrantyMonths,
        warranty_evidence_reference=t.source if t.warrantyMonths is not None else None,
    )
    if performance is not None:
        payload["performance"] = performance
    return payload
