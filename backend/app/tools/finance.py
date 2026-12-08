"""Deterministic finance tools. Keep calculations out of LLM prompts."""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP

from app.schemas.finance import (
    BudgetAssessment,
    BudgetSnapshot,
    PaymentTermsComparison,
    QuoteFinanceCheck,
    VendorQuote,
)

CENT = Decimal("0.01")


def _money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def calculate_total_cost(quote: VendorQuote) -> tuple[Decimal, Decimal]:
    """Return (line-item subtotal, landed total) using Decimal arithmetic."""
    subtotal = _money(
        sum((line.quantity * line.unit_price for line in quote.line_items), Decimal("0.00"))
    )
    total = _money(
        subtotal + quote.tax_amount + quote.shipping_amount - quote.discount_amount
    )
    return subtotal, total


def verify_quotation(quote: VendorQuote, calculated_total: Decimal) -> list[str]:
    """Report arithmetic differences; never silently correct a supplier quote."""
    discrepancies: list[str] = []
    for line in quote.line_items:
        if line.stated_line_total is None:
            continue
        expected = _money(line.quantity * line.unit_price)
        if abs(expected - line.stated_line_total) > CENT:
            discrepancies.append(
                f"Line '{line.description}' states {line.stated_line_total} "
                f"but quantity × unit price is {expected}."
            )

    if quote.stated_total is None:
        discrepancies.append("The quotation does not state a final total.")
    else:
        difference = _money(quote.stated_total - calculated_total)
        if abs(difference) > CENT:
            direction = "higher" if difference > 0 else "lower"
            discrepancies.append(f"Stated total is {abs(difference)} {quote.currency} {direction} than calculated.")
    return discrepancies


def compare_costs(quotes: list[QuoteFinanceCheck]) -> list[QuoteFinanceCheck] | None:
    """Sort quotes by calculated landed cost; return None for mixed currencies."""
    currencies = {quote.currency for quote in quotes}
    if len(currencies) != 1:
        return None
    return sorted(quotes, key=lambda quote: (quote.calculated_total, quote.vendor_name.casefold()))


def calculate_potential_savings(sorted_quotes: list[QuoteFinanceCheck]) -> Decimal | None:
    """Estimate the gap between the two lowest quotes, not guaranteed savings."""
    if len(sorted_quotes) < 2:
        return None
    return _money(sorted_quotes[1].calculated_total - sorted_quotes[0].calculated_total)


def get_budget(
    budget: BudgetSnapshot | None,
    *,
    quote_currency: str | None,
    lowest_quote_total: Decimal | None,
) -> BudgetAssessment | None:
    """Assess budget from a supplied snapshot; this tool does not invent budget data."""
    if budget is None:
        return None

    remaining = _money(budget.allocated_amount - budget.committed_amount)
    if quote_currency != budget.currency or lowest_quote_total is None:
        status = "unknown"
    elif lowest_quote_total <= remaining:
        status = "within_budget"
    else:
        status = "over_budget"

    return BudgetAssessment(
        currency=budget.currency,
        allocated_amount=budget.allocated_amount,
        committed_amount=budget.committed_amount,
        remaining_amount=remaining,
        lowest_quote_total=lowest_quote_total if quote_currency == budget.currency else None,
        status=status,
    )


def compare_payment_terms(quotes: list[VendorQuote]) -> PaymentTermsComparison:
    terms = [
        {"vendor_name": quote.vendor_name, "payment_terms": quote.payment_terms}
        for quote in quotes
    ]
    distinct_terms = {quote.payment_terms.casefold() for quote in quotes if quote.payment_terms}
    terms_differ = len(distinct_terms) > 1
    has_missing_terms = any(quote.payment_terms is None for quote in quotes)
    return PaymentTermsComparison(
        terms_by_vendor=terms,
        terms_differ=terms_differ,
        review_recommended=terms_differ or has_missing_terms,
    )
