"""Exact Branch-and-Bound min-cost split procurement optimizer."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

from app.schemas.procurement import SplitAllocation, SplitPlan
from app.schemas.vendor_research import ResearchQuote
from app.tools.finance import calculate_total_cost

CENT = Decimal("0.01")


@dataclass(frozen=True)
class SplitCandidate:
    vendor_name: str
    currency: str
    unit_price: Decimal
    tax_rate: Decimal
    fixed_shipping: Decimal
    max_stock: int
    min_order_qty: int
    quote_quantity: int
    exact_quote_total: Decimal
    exact_quote_subtotal: Decimal
    exact_quote_tax: Decimal
    delivery_days: int | None
    reliability_percent: Decimal | None


def candidate_from_quote(
    quote: ResearchQuote,
    *,
    requested_quantity: int,
    reliability_percent: Decimal | None = None,
) -> SplitCandidate:
    """Convert a verified ResearchQuote into a normalized SplitCandidate."""
    quote_subtotal, exact_total = calculate_total_cost(quote)
    quote_qty = int(sum(line.quantity for line in quote.line_items))
    quote_qty = max(1, quote_qty)

    if len(quote.line_items) == 1 and quote.discount_amount == 0:
        unit_price = quote.line_items[0].unit_price
    else:
        unit_price = (
            (quote_subtotal - quote.discount_amount) / Decimal(quote_qty)
        ).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)

    tax_base = quote_subtotal - quote.discount_amount
    tax_rate = (quote.tax_amount / tax_base) if tax_base > 0 else Decimal("0")
    max_stock = (
        quote.available_stock if quote.available_stock is not None else requested_quantity
    )
    min_qty = max(1, quote.min_order_qty)

    return SplitCandidate(
        vendor_name=quote.vendor_name,
        currency=quote.currency,
        unit_price=unit_price,
        tax_rate=tax_rate,
        fixed_shipping=quote.shipping_amount,
        max_stock=max_stock,
        min_order_qty=min_qty,
        quote_quantity=quote_qty,
        exact_quote_total=exact_total,
        exact_quote_subtotal=quote_subtotal,
        exact_quote_tax=quote.tax_amount,
        delivery_days=quote.delivery_days,
        reliability_percent=reliability_percent,
    )


def _allocation_cost(candidate: SplitCandidate, qty: int) -> tuple[Decimal, Decimal, Decimal, Decimal]:
    """Return (subtotal, tax_amount, shipping_amount, total_cost) for qty units."""
    if qty == candidate.quote_quantity:
        return (
            candidate.exact_quote_subtotal,
            candidate.exact_quote_tax,
            candidate.fixed_shipping,
            candidate.exact_quote_total,
        )
    subtotal = (candidate.unit_price * Decimal(qty)).quantize(CENT, rounding=ROUND_HALF_UP)
    tax = (subtotal * candidate.tax_rate).quantize(CENT, rounding=ROUND_HALF_UP)
    shipping = candidate.fixed_shipping
    total = (subtotal + tax + shipping).quantize(CENT, rounding=ROUND_HALF_UP)
    return subtotal, tax, shipping, total


def solve_split_procurement(
    candidates: list[SplitCandidate],
    *,
    requested_quantity: int,
    budget_remaining: Decimal | None = None,
    max_split_vendors: int = 3,
) -> SplitPlan | None:
    """Find the provably minimum-cost split allocation meeting demand, stock, and MOQ.

    Uses Branch-and-Bound with a fractional marginal-cost lower bound. Ties on total
    cost prefer fewer split vendors (1 over 2 over 3), then higher reliability, then
    faster delivery. Returns None if demand cannot be met within budget/stock limits.
    """
    if requested_quantity <= 0 or not candidates:
        return None

    usable = [
        c for c in candidates
        if c.max_stock >= c.min_order_qty and c.max_stock > 0
    ]
    if not usable:
        return None

    currencies = {c.currency for c in usable}
    if len(currencies) != 1:
        return None
    currency = usable[0].currency

    if sum(c.max_stock for c in usable) < requested_quantity:
        return None

    ordered = sorted(
        usable,
        key=lambda c: (
            c.unit_price * (Decimal("1") + c.tax_rate),
            -(c.reliability_percent if c.reliability_percent is not None else Decimal("-1")),
            c.delivery_days if c.delivery_days is not None else 999999,
            c.vendor_name.casefold(),
        ),
    )

    n = len(ordered)
    suffix_stock = [0] * (n + 1)
    for i in range(n - 1, -1, -1):
        suffix_stock[i] = suffix_stock[i + 1] + ordered[i].max_stock

    has_nontrivial_moq = any(c.min_order_qty > 1 for c in ordered)

    def _marginal_lower_bound(start_idx: int, rem_qty: int) -> Decimal | None:
        if rem_qty == 0:
            return Decimal("0.00")
        if suffix_stock[start_idx] < rem_qty:
            return None
        need = rem_qty
        lb = Decimal("0.00")
        for j in range(start_idx, n):
            take = min(need, ordered[j].max_stock)
            if take > 0:
                lb += ordered[j].unit_price * Decimal(take) * (Decimal("1") + ordered[j].tax_rate)
                need -= take
            if need == 0:
                break
        return lb.quantize(CENT, rounding=ROUND_HALF_UP)

    best_score: tuple[Decimal, int, Decimal, int, tuple[str, ...]] | None = None
    best_quantities: dict[int, int] | None = None

    def _solution_rank(
        cost: Decimal, chosen: dict[int, int]
    ) -> tuple[Decimal, int, Decimal, int, tuple[str, ...]]:
        rels = [
            ordered[idx].reliability_percent
            for idx in chosen
            if ordered[idx].reliability_percent is not None
        ]
        avg_rel = sum(rels, Decimal("0")) / Decimal(len(rels)) if rels else Decimal("-1")
        max_days = max(
            (ordered[idx].delivery_days or 0) for idx in chosen
        )
        names = tuple(sorted(ordered[idx].vendor_name.casefold() for idx in chosen))
        return (cost, len(chosen), -avg_rel, max_days, names)

    def _search(
        idx: int,
        rem_qty: int,
        cur_cost: Decimal,
        chosen: dict[int, int],
    ) -> None:
        nonlocal best_score, best_quantities

        if rem_qty == 0:
            if budget_remaining is not None and cur_cost > budget_remaining:
                return
            rank = _solution_rank(cur_cost, chosen)
            if best_score is None or rank < best_score:
                best_score = rank
                best_quantities = dict(chosen)
            return

        if idx >= n or len(chosen) >= max_split_vendors:
            return

        if suffix_stock[idx] < rem_qty:
            return

        lb = _marginal_lower_bound(idx, rem_qty)
        if lb is None:
            return
        optimistic = cur_cost + lb
        if budget_remaining is not None and optimistic > budget_remaining:
            return
        if best_score is not None and optimistic > best_score[0]:
            return

        cand = ordered[idx]
        max_take = min(rem_qty, cand.max_stock)

        take_options: list[int] = []
        if max_take >= cand.min_order_qty:
            take_options.append(max_take)
            if has_nontrivial_moq:
                # Allow leaving exact MOQ room for downstream suppliers when MOQ > 1.
                for j in range(idx + 1, n):
                    leave = ordered[j].min_order_qty
                    alt = rem_qty - leave
                    if cand.min_order_qty <= alt < max_take and alt not in take_options:
                        take_options.append(alt)

        for take in take_options:
            _, _, _, alloc_cost = _allocation_cost(cand, take)
            next_cost = cur_cost + alloc_cost
            if budget_remaining is not None and next_cost > budget_remaining:
                continue
            if best_score is not None and next_cost > best_score[0]:
                continue
            chosen[idx] = take
            _search(idx + 1, rem_qty - take, next_cost, chosen)
            del chosen[idx]

        # Branch: skip vendor idx
        _search(idx + 1, rem_qty, cur_cost, chosen)

    _search(0, requested_quantity, Decimal("0.00"), {})

    if best_quantities is None or best_score is None:
        return None

    total_cost = best_score[0]
    is_split = len(best_quantities) > 1
    allocations: list[SplitAllocation] = []

    for idx in sorted(best_quantities, key=lambda i: (-best_quantities[i], ordered[i].vendor_name.casefold())):
        cand = ordered[idx]
        qty = best_quantities[idx]
        subtotal, tax, shipping, alloc_total = _allocation_cost(cand, qty)
        share = (
            (Decimal(qty) * Decimal("100") / Decimal(requested_quantity))
            .quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
        )
        if is_split:
            rationale = (
                f"Allocated {qty} of {requested_quantity} units ({share}%) within "
                f"{cand.max_stock}-unit confirmed stock at {cand.unit_price} {cand.currency}/unit."
            )
        else:
            rationale = (
                f"Single-vendor fulfillment for all {qty} units at lowest verified landed cost "
                f"({alloc_total} {cand.currency})."
            )
        allocations.append(
            SplitAllocation(
                vendor_name=cand.vendor_name,
                allocated_quantity=qty,
                available_stock=cand.max_stock,
                unit_price=cand.unit_price.quantize(CENT, rounding=ROUND_HALF_UP),
                tax_amount=tax,
                shipping_amount=shipping,
                subtotal=subtotal,
                total_cost=alloc_total,
                currency=cand.currency,
                delivery_days=cand.delivery_days,
                reliability_percent=cand.reliability_percent,
                share_percent=share,
                rationale=rationale,
            )
        )

    parts = [f"{a.vendor_name} ({a.allocated_quantity} units)" for a in allocations]
    summary = (
        f"Split across {len(allocations)} compliant vendors: {' + '.join(parts)} "
        f"for {total_cost} {currency} total."
        if is_split
        else f"Fulfilled by {allocations[0].vendor_name} ({requested_quantity} units) for {total_cost} {currency}."
    )

    return SplitPlan(
        is_split=is_split,
        total_requested_quantity=requested_quantity,
        total_allocated_quantity=requested_quantity,
        unallocated_quantity=0,
        total_cost=total_cost,
        currency=currency,
        allocations=allocations,
        summary=summary,
    )
