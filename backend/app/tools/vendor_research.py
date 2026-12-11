"""Deterministic comparison tools for supplier quotes and supplied history."""

from __future__ import annotations

import re
from decimal import Decimal, ROUND_HALF_UP
from statistics import median

from app.schemas.vendor_research import ResearchQuote, VendorPerformance
from app.tools.finance import calculate_total_cost, verify_quotation

ONE_DECIMAL = Decimal("0.1")


def calculate_reliability(
    performance: VendorPerformance | None, *, minimum_orders: int
) -> Decimal | None:
    """Score only complete, referenced delivery history with enough orders."""
    if (
        performance is None
        or performance.completed_orders < minimum_orders
        or not performance.evidence_reference
        or performance.on_time_deliveries + performance.late_deliveries
        != performance.completed_orders
    ):
        return None
    return (
        Decimal(performance.on_time_deliveries)
        * Decimal("100")
        / Decimal(performance.completed_orders)
    ).quantize(ONE_DECIMAL, rounding=ROUND_HALF_UP)


def calculate_quote_checks(quote: ResearchQuote) -> tuple[Decimal, Decimal, list[str]]:
    """Reuse Finance Agent arithmetic to avoid duplicate calculation logic."""
    subtotal, calculated_total = calculate_total_cost(quote)
    return subtotal, calculated_total, verify_quotation(quote, calculated_total)


def calculate_price_variances(
    totals_by_vendor: dict[str, tuple[str, Decimal]], threshold_percent: Decimal
) -> dict[str, Decimal | None]:
    """Compare against same-currency medians; leave small samples unscored."""
    grouped: dict[str, list[tuple[str, Decimal]]] = {}
    for vendor_name, (currency, total) in totals_by_vendor.items():
        grouped.setdefault(currency, []).append((vendor_name, total))

    variances: dict[str, Decimal | None] = {vendor: None for vendor in totals_by_vendor}
    for currency_quotes in grouped.values():
        if len(currency_quotes) < 3:
            continue
        midpoint = median([total for _, total in currency_quotes])
        if midpoint == 0:
            continue
        for vendor_name, total in currency_quotes:
            variances[vendor_name] = (
                (total - midpoint) * Decimal("100") / midpoint
            ).quantize(ONE_DECIMAL, rounding=ROUND_HALF_UP)
    return variances


def flag_price_outlier(
    variance_percent: Decimal | None, threshold_percent: Decimal
) -> str | None:
    if variance_percent is None or abs(variance_percent) < threshold_percent:
        return None
    direction = "above" if variance_percent > 0 else "below"
    return (
        f"Calculated landed cost is {abs(variance_percent)}% {direction} the same-currency "
        "quote median; confirm the scope and line items."
    )


def compare_delivery(quote: ResearchQuote, maximum_delivery_days: int | None) -> list[str]:
    if maximum_delivery_days is None:
        return []
    if quote.delivery_days is None:
        return ["Delivery timeline was not supplied; compare it with the request SLA."]
    if not quote.delivery_evidence_reference:
        return ["Delivery timeline has no supporting quote reference."]
    if quote.delivery_days > maximum_delivery_days:
        return [
            f"Delivery is {quote.delivery_days} days; the request allows at most {maximum_delivery_days}."
        ]
    return []


def compare_quote_scope(
    quote: ResearchQuote,
    requested_item_description: str | None,
    requested_quantity: int | None,
) -> list[str]:
    """Check that a structured quote appears to cover the requested item and quantity."""
    if not requested_item_description:
        return []
    normalize = lambda value: set(re.findall(r"[a-z0-9]+", value.casefold()))
    requested_words = normalize(requested_item_description)
    matching_lines = [
        line for line in quote.line_items if requested_words <= normalize(line.description)
    ]
    if not matching_lines:
        return ["Quote line descriptions do not clearly match the requested item; confirm scope manually."]
    if requested_quantity is None:
        return []
    quoted_quantity = sum((line.quantity for line in matching_lines), Decimal("0"))
    expected_quantity = (
        Decimal(min(requested_quantity, quote.available_stock))
        if quote.available_stock is not None and 0 < quote.available_stock < requested_quantity
        else Decimal(requested_quantity)
    )
    if quoted_quantity != expected_quantity:
        return [
            f"Quote quantity is {quoted_quantity}; request or external inventory shortfall is {expected_quantity}."
        ]
    return []


def compare_specifications(quote: ResearchQuote, required_specifications: list[str]) -> list[str]:
    """Flag requested specifications that are not explicit in quote line descriptions."""
    if not required_specifications:
        return []
    quoted_words = set(
        re.findall(
            r"[a-z0-9]+",
            " ".join(line.description for line in quote.line_items).casefold(),
        )
    )
    missing = [
        specification
        for specification in required_specifications
        if not set(re.findall(r"[a-z0-9]+", specification.casefold())).issubset(quoted_words)
    ]
    if not missing:
        return []
    return [
        "These requested specifications were not explicit in the quote line descriptions; confirm with the supplier: "
        + ", ".join(missing)
        + "."
    ]
