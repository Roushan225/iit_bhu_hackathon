"""Procurement Coordinator: run specialists and prepare a human-review shortlist."""

from __future__ import annotations

import asyncio
from decimal import Decimal

from app.agents.compliance import run_compliance_agent
from app.agents.finance import run_finance_agent
from app.agents.vendor_research import run_vendor_research
from app.core.config import Settings
from app.schemas.compliance import ComplianceEvaluationRequest, ComplianceEvaluationResponse, ComplianceVendor
from app.schemas.finance import FinanceEvaluationRequest, FinanceEvaluationResponse, VendorQuote
from app.schemas.procurement import ProcurementEvaluationRequest, ProcurementEvaluationResponse
from app.schemas.vendor_research import VendorResearchRequest, VendorResearchResponse


def _merge_compliance_vendor_data(request: ProcurementEvaluationRequest) -> list[ComplianceVendor]:
    """Combine supplier records with quote dates, warranty, and quote references."""
    supplied = {vendor.vendor_name.casefold(): vendor.model_dump() for vendor in request.vendor_records}
    quote_names = {quote.vendor_name.casefold() for quote in request.quotes}
    unknown_suppliers = set(supplied) - quote_names
    if unknown_suppliers:
        raise ValueError("Vendor records must match suppliers in the quote list")

    merged: list[ComplianceVendor] = []
    for quote in request.quotes:
        vendor_data = supplied.get(quote.vendor_name.casefold(), {"vendor_name": quote.vendor_name})
        vendor_data["vendor_name"] = quote.vendor_name
        if quote.quote_valid_until is not None:
            vendor_data["quote_valid_until"] = quote.quote_valid_until
        if quote.quote_evidence_reference:
            vendor_data["quote_evidence_reference"] = quote.quote_evidence_reference
        if quote.warranty_months is not None:
            vendor_data["warranty_months"] = quote.warranty_months
        if quote.warranty_evidence_reference:
            vendor_data["warranty_evidence_reference"] = quote.warranty_evidence_reference
        merged.append(ComplianceVendor.model_validate(vendor_data))
    return merged


def _choose_provisional_vendor(
    *,
    finance_report: FinanceEvaluationResponse,
    compliance_report: ComplianceEvaluationResponse,
    research_report: VendorResearchResponse,
) -> str | None:
    """Choose the cheapest fully evidenced quote that passes all supplied checks."""
    budget = finance_report.budget
    if budget is None or budget.status != "within_budget":
        return None

    global_findings = [finding for finding in compliance_report.findings if finding.vendor_name is None]
    if any(finding.status != "pass" for finding in global_findings):
        return None

    compliance_by_vendor: dict[str, list] = {}
    for finding in compliance_report.findings:
        if finding.vendor_name:
            compliance_by_vendor.setdefault(finding.vendor_name.casefold(), []).append(finding)

    finance_by_vendor = {quote.vendor_name.casefold(): quote for quote in finance_report.quotes}
    research_by_vendor = {quote.vendor_name.casefold(): quote for quote in research_report.quotes}
    candidates: list[tuple[str, Decimal]] = []

    for vendor_name, finance_quote in finance_by_vendor.items():
        if not compliance_by_vendor.get(vendor_name):
            continue
        if any(item.status != "pass" for item in compliance_by_vendor[vendor_name]):
            continue
        if finance_quote.discrepancies or not finance_quote.payment_terms:
            continue
        research_quote = research_by_vendor.get(vendor_name)
        if research_quote is None or research_quote.findings:
            continue
        if finance_quote.currency != budget.currency:
            continue
        if finance_quote.calculated_total > budget.remaining_amount:
            continue
        candidates.append((finance_quote.vendor_name, finance_quote.calculated_total))

    if not candidates:
        return None
    return min(candidates, key=lambda candidate: (candidate[1], candidate[0].casefold()))[0]


async def run_procurement_coordinator(
    request: ProcurementEvaluationRequest, settings: Settings
) -> ProcurementEvaluationResponse:
    """Coordinate the Finance, Compliance, and Vendor Research specialists."""
    finance_request = FinanceEvaluationRequest(
        purchase_request_id=request.purchase_request_id,
        budget=request.budget,
        quotes=[VendorQuote.model_validate(quote.model_dump()) for quote in request.quotes],
    )
    compliance_request = ComplianceEvaluationRequest(
        purchase_request_id=request.purchase_request_id,
        assessment_date=request.assessment_date,
        purchase_amount=request.purchase_amount,
        currency=request.currency,
        vendors=_merge_compliance_vendor_data(request),
        requirements=request.compliance_requirements,
        approvals=request.approvals,
        policy_question=request.policy_question,
        contract_question=request.contract_question,
    )
    research_request = VendorResearchRequest(
        purchase_request_id=request.purchase_request_id,
        maximum_delivery_days=request.maximum_delivery_days,
        minimum_orders_for_reliability=request.minimum_orders_for_reliability,
        price_outlier_threshold_percent=request.price_outlier_threshold_percent,
        quotes=request.quotes,
    )

    finance_report, compliance_report, research_report = await asyncio.gather(
        run_finance_agent(finance_request, settings),
        run_compliance_agent(compliance_request, settings),
        asyncio.to_thread(run_vendor_research, research_request),
    )

    recommended_vendor = _choose_provisional_vendor(
        finance_report=finance_report,
        compliance_report=compliance_report,
        research_report=research_report,
    )
    if recommended_vendor:
        recommendation_status = "provisional_for_human_review"
        rationale = (
            f"{recommended_vendor} has the lowest calculated cost among quotes that passed "
            "the supplied budget, compliance, evidence, and quote checks. A manager must review and approve it."
        )
    else:
        recommendation_status = "no_clear_candidate"
        rationale = (
            "No quote passed all supplied budget and compliance checks with sufficient evidence. "
            "Review the agent findings and resolve missing information before recommending a supplier."
        )

    return ProcurementEvaluationResponse(
        purchase_request_id=request.purchase_request_id,
        finance=finance_report,
        compliance=compliance_report,
        vendor_research=research_report,
        recommended_vendor=recommended_vendor,
        recommendation_status=recommendation_status,
        requires_human_approval=True,
        rationale=rationale,
    )
