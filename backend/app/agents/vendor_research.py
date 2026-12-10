"""Vendor Research Agent over structured quote and history inputs."""

from __future__ import annotations

from collections import defaultdict
from decimal import Decimal

from app.core.tracing import trace_inputs, traceable
from app.schemas.vendor_research import (
    VendorQuoteResearch,
    VendorResearchRequest,
    VendorResearchResponse,
)
from app.tools.vendor_research import (
    calculate_price_variances,
    calculate_quote_checks,
    calculate_reliability,
    compare_delivery,
    compare_quote_scope,
    compare_specifications,
    flag_price_outlier,
)


@traceable(name="Vendor Research Agent", run_type="chain", process_inputs=trace_inputs)
def run_vendor_research(request: VendorResearchRequest) -> VendorResearchResponse:
    """Compare landed costs, delivery, quote arithmetic, and supplied vendor history."""
    calculated: dict[str, tuple[str, Decimal, list[str]]] = {}
    totals_by_vendor: dict[str, tuple[str, Decimal]] = {}
    warnings: list[str] = []

    for quote in request.quotes:
        _, total, quote_checks = calculate_quote_checks(quote)
        calculated[quote.vendor_name] = (quote.currency, total, quote_checks)
        totals_by_vendor[quote.vendor_name] = (quote.currency, total)

    variances = calculate_price_variances(
        totals_by_vendor, request.price_outlier_threshold_percent
    )

    quotes: list[VendorQuoteResearch] = []
    for quote in request.quotes:
        currency, total, quote_checks = calculated[quote.vendor_name]
        findings = compare_delivery(quote, request.maximum_delivery_days)
        findings.extend(
            compare_quote_scope(
                quote,
                request.requested_item_description,
                request.requested_quantity,
            )
        )
        findings.extend(compare_specifications(quote, request.required_specifications))
        variance = variances[quote.vendor_name]
        outlier = flag_price_outlier(variance, request.price_outlier_threshold_percent)
        if outlier:
            findings.append(outlier)

        reliability = calculate_reliability(
            quote.performance,
            minimum_orders=request.minimum_orders_for_reliability,
        )
        if quote.performance and reliability is None:
            findings.append(
                "Reliability was not scored: history needs enough completed orders, complete delivery outcomes, and a source reference."
            )

        quotes.append(
            VendorQuoteResearch(
                vendor_name=quote.vendor_name,
                currency=currency,
                calculated_total=total,
                stated_total=quote.stated_total,
                delivery_days=quote.delivery_days,
                reliability_percent=reliability,
                completed_orders=quote.performance.completed_orders if quote.performance else None,
                rank=None,
                price_variance_from_median_percent=variance,
                quote_checks=quote_checks,
                findings=findings,
            )
        )

    # Ranks are assigned within currency groups; different currencies are never compared.
    grouped: dict[str, list[VendorQuoteResearch]] = defaultdict(list)
    for quote in quotes:
        grouped[quote.currency].append(quote)
    for currency_quotes in grouped.values():
        ordered = sorted(
            currency_quotes,
            key=lambda item: (item.calculated_total, item.vendor_name.casefold()),
        )
        for rank, quote in enumerate(ordered, start=1):
            quote.rank = rank

    currencies = {quote.currency for quote in quotes}
    lowest_cost_vendor = (
        min(quotes, key=lambda quote: quote.calculated_total).vendor_name
        if len(currencies) == 1
        else None
    )
    if lowest_cost_vendor is None:
        warnings.append("Quotes use different currencies; no overall cost winner is reported.")

    delivery_evidence = [
        quote
        for quote in request.quotes
        if quote.delivery_days is not None and quote.delivery_evidence_reference
    ]
    fastest_delivery_vendor = (
        min(delivery_evidence, key=lambda quote: quote.delivery_days).vendor_name
        if delivery_evidence
        else None
    )

    reliability_quotes = [quote for quote in quotes if quote.reliability_percent is not None]
    most_reliable_vendor = (
        max(
            reliability_quotes,
            key=lambda quote: (quote.reliability_percent, quote.completed_orders or 0),
        ).vendor_name
        if reliability_quotes
        else None
    )

    if not any(quote.performance for quote in request.quotes):
        warnings.append("No vendor delivery-history data was supplied; reliability was not evaluated.")
    elif not reliability_quotes:
        warnings.append("No vendor has enough verified history for a reliability comparison.")
    if any(quote.delivery_days is None or not quote.delivery_evidence_reference for quote in request.quotes):
        warnings.append("Some delivery timelines are missing or lack a source reference.")
    if not any(len(group) >= 3 for group in grouped.values()):
        warnings.append("Price outlier screening needs at least three quotes in the same currency.")

    return VendorResearchResponse(
        purchase_request_id=request.purchase_request_id,
        quotes=quotes,
        lowest_cost_vendor=lowest_cost_vendor,
        fastest_delivery_vendor=fastest_delivery_vendor,
        most_reliable_vendor=most_reliable_vendor,
        warnings=warnings,
    )
