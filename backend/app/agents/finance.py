"""Finance Agent orchestration built from small, deterministic tools."""

from __future__ import annotations

from app.core.config import Settings
from app.core.tracing import trace_inputs, traceable
from app.schemas.finance import (
    FinanceEvaluationRequest,
    FinanceEvaluationResponse,
    FinancePolicySource,
    QuoteFinanceCheck,
)
from app.services.rag.retrieval import retrieve_chunks
from app.tools.finance import (
    calculate_potential_savings,
    calculate_total_cost,
    compare_costs,
    compare_payment_terms,
    get_budget,
    verify_quotation,
)


async def retrieve_finance_policy(question: str, settings: Settings) -> list[FinancePolicySource]:
    """Find finance-policy passages in the existing RAG index, if requested."""
    result = await retrieve_chunks(
        f"Finance policy procurement budget: {question}",
        top_k=3,
        settings=settings,
    )
    return [
        FinancePolicySource(
            document_id=match["document_id"],
            filename=match["filename"],
            page_number=match["page_number"],
            content=match["chunk_text"],
            similarity_score=match["similarity_score"],
        )
        for match in result["results"]
    ]


@traceable(name="Finance Agent", run_type="chain", process_inputs=trace_inputs)
async def run_finance_agent(
    request: FinanceEvaluationRequest, settings: Settings
) -> FinanceEvaluationResponse:
    """Run finance checks and return a traceable, structured recommendation."""
    quote_checks: list[QuoteFinanceCheck] = []
    warnings: list[str] = []

    for quote in request.quotes:
        subtotal, calculated_total = calculate_total_cost(quote)
        discrepancies = verify_quotation(quote, calculated_total)
        quote_checks.append(
            QuoteFinanceCheck(
                vendor_name=quote.vendor_name,
                currency=quote.currency,
                subtotal=subtotal,
                tax_amount=quote.tax_amount,
                shipping_amount=quote.shipping_amount,
                discount_amount=quote.discount_amount,
                calculated_total=calculated_total,
                stated_total=quote.stated_total,
                discrepancies=discrepancies,
                payment_terms=quote.payment_terms,
            )
        )
        warnings.extend(f"{quote.vendor_name}: {item}" for item in discrepancies)

    sorted_quotes = compare_costs(quote_checks)
    all_same_currency = sorted_quotes is not None
    if not all_same_currency:
        warnings.append("Quotes use different currencies; costs were not ranked or compared.")

    payment_terms = compare_payment_terms(request.quotes)
    if payment_terms.review_recommended:
        warnings.append("Payment terms differ or are missing; finance review is recommended.")

    lowest_quote = sorted_quotes[0] if sorted_quotes else None
    currency = lowest_quote.currency if lowest_quote else None
    budget_assessment = get_budget(
        request.budget,
        quote_currency=currency if all_same_currency else None,
        lowest_quote_total=lowest_quote.calculated_total if lowest_quote else None,
    )
    if budget_assessment is None:
        warnings.append("No budget snapshot was provided; budget status is unknown.")
    elif budget_assessment.status == "unknown":
        warnings.append("Budget and quote currencies differ or quote costs cannot be compared.")
    elif budget_assessment.status == "over_budget":
        warnings.append("The lowest calculated quote exceeds the remaining budget.")

    policy_sources: list[FinancePolicySource] = []
    if request.policy_question:
        policy_sources = await retrieve_finance_policy(request.policy_question, settings)
        if policy_sources:
            warnings.append(
                "Policy matches come from the shared RAG index; confirm that each source is an active finance policy."
            )
        else:
            warnings.append("No relevant finance-policy passages were found in the RAG index.")

    return FinanceEvaluationResponse(
        purchase_request_id=request.purchase_request_id,
        currency=currency,
        budget=budget_assessment,
        quotes=quote_checks,
        lowest_cost_vendor=lowest_quote.vendor_name if lowest_quote else None,
        potential_savings_vs_next_quote=(
            calculate_potential_savings(sorted_quotes) if sorted_quotes else None
        ),
        payment_terms=payment_terms,
        policy_sources=policy_sources,
        warnings=warnings,
    )
