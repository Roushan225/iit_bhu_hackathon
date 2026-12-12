"""Authorize structured proposals against trusted procurement data."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.compliance import ComplianceEvaluationRequest, ComplianceVendor
from app.schemas.finance import Money
from app.schemas.procurement import ProcurementEvaluationRequest, ProcurementEvaluationResponse
from app.schemas.vendor_research import ResearchQuote
from app.tools.compliance import evaluate_compliance
from app.tools.finance import calculate_total_cost, verify_quotation
from app.tools.orchestrator import check_inventory
from app.tools.split_optimizer import _allocation_cost, candidate_from_quote
from app.tools.vendor_research import compare_delivery, compare_quote_scope, compare_specifications

from .results import Decision, Finding, Reason, Severity, Status


class PurchaseTerms(BaseModel):
    """Terms shared by proposals and the server-side approval record."""

    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)

    purchase_request_id: str = Field(min_length=1, max_length=100)
    vendor_name: str = Field(min_length=1, max_length=200)
    amount: Money
    currency: str = Field(pattern=r"^[A-Z]{3}$")


class ProcurementProposal(PurchaseTerms):
    action: Literal["recommend_vendor", "create_mock_purchase_order"]


class RecordedApproval(PurchaseTerms):
    """Snapshot constructed by the caller from authenticated, current server records."""

    reviewed_workflow_id: str = Field(min_length=1, max_length=100)
    status: Literal["approved", "pending", "rejected"]
    reviewed_quote: ResearchQuote
    reviewed_quotes: tuple[ResearchQuote, ...] | None = None


def _terms_match(left: PurchaseTerms, right: PurchaseTerms) -> bool:
    return (
        left.purchase_request_id == right.purchase_request_id
        and left.vendor_name.casefold() == right.vendor_name.casefold()
        and left.amount == right.amount
        and left.currency == right.currency
    )


def _vendor_records(request: ProcurementEvaluationRequest) -> list[ComplianceVendor]:
    supplied = {vendor.vendor_name.casefold(): vendor for vendor in request.vendor_records}
    records = []
    for quote in request.quotes:
        vendor = supplied.get(quote.vendor_name.casefold())
        fields = vendor.model_dump() if vendor else {}
        fields["vendor_name"] = quote.vendor_name
        for key in (
            "quote_valid_until", "quote_evidence_reference",
            "warranty_months", "warranty_evidence_reference",
        ):
            value = getattr(quote, key)
            if value is not None:
                fields[key] = value
        records.append(ComplianceVendor.model_validate(fields))
    return records


def quote_for_review(
    request: ProcurementEvaluationRequest, vendor_name: str,
) -> ResearchQuote | None:
    """Snapshot the unique selected quote, including effective warranty and expiry."""
    key = vendor_name.casefold()
    selected = [
        (quote, record)
        for quote, record in zip(request.quotes, _vendor_records(request), strict=True)
        if quote.vendor_name.casefold() == key
    ]
    if len(selected) != 1:
        return None
    quote, record = selected[0]
    return quote.model_copy(deep=True, update={
        "quote_valid_until": record.quote_valid_until,
        "quote_evidence_reference": record.quote_evidence_reference,
        "warranty_months": record.warranty_months,
        "warranty_evidence_reference": record.warranty_evidence_reference,
        "performance": None,
    })


def validate_procurement_proposal(
    proposal: ProcurementProposal,
    request: ProcurementEvaluationRequest,
    deterministic: ProcurementEvaluationResponse,
    *,
    approval: RecordedApproval | None = None,
) -> Decision:
    """Gate a proposal against a fresh, trusted result and its authoritative inputs."""
    findings: dict[Reason, Finding] = {}

    def reject(code: Reason, message: str) -> None:
        findings[code] = Finding(code, Severity.HIGH, message)

    vendor_key = proposal.vendor_name.casefold()
    finance, compliance, research = deterministic.finance, deterministic.compliance, deterministic.vendor_research
    details = request.request_details or deterministic.request_details
    inventory = check_inventory(details, request.inventory_snapshot) if details else None
    if (
        proposal.purchase_request_id != deterministic.purchase_request_id
        or (request.purchase_request_id is not None and request.purchase_request_id != proposal.purchase_request_id)
        or deterministic.intake_status != "ready"
        or deterministic.inventory.status != "partial"
        or inventory != deterministic.inventory
        or details != deterministic.request_details
        or not deterministic.requires_human_approval
        or request.human_approval == "rejected"
        or deterministic.agent_errors
        or deterministic.recommendation_status != "provisional_for_human_review"
        or deterministic.workflow_status != "awaiting_human_approval"
        or deterministic.approval.status != "pending"
        or deterministic.mock_purchase_order is not None
        or (deterministic.recommended_vendor or "").casefold() != vendor_key
        or finance is None or compliance is None or research is None
    ):
        reject(Reason.DETERMINISTIC_MISMATCH, "Proposal does not match the pending deterministic recommendation.")

    is_split_plan = deterministic.split_plan is not None and deterministic.split_plan.is_split
    total: Decimal | None = None
    target_vendor_keys: set[str] = {vendor_key}

    if is_split_plan and deterministic.split_plan is not None:
        split_plan = deterministic.split_plan
        expected_qty = inventory.external_quantity_needed if inventory else None
        allocs = split_plan.allocations
        alloc_keys = [alloc.vendor_name.casefold() for alloc in allocs]
        target_vendor_keys = set(alloc_keys)

        if (
            len(allocs) < 2
            or len(target_vendor_keys) != len(allocs)
            or split_plan.unallocated_quantity != 0
            or (expected_qty is not None and split_plan.total_allocated_quantity != expected_qty)
            or sum(alloc.allocated_quantity for alloc in allocs) != split_plan.total_allocated_quantity
        ):
            reject(Reason.DETERMINISTIC_MISMATCH, "Split allocation quantities do not match the requested external shortfall.")

        computed_split_total = Decimal("0.00")
        for alloc in allocs:
            v_key = alloc.vendor_name.casefold()
            v_input = [quote for quote in request.quotes if quote.vendor_name.casefold() == v_key]
            v_finance = [quote for quote in finance.quotes if quote.vendor_name.casefold() == v_key] if finance else []
            v_research = [quote for quote in research.quotes if quote.vendor_name.casefold() == v_key] if research else []
            if len(v_input) != 1 or len(v_finance) != 1 or len(v_research) != 1:
                reject(Reason.VENDOR_INELIGIBLE, "Each split vendor needs one verified quote across the procurement checks.")
                continue
            quote = v_input[0]
            _, q_total = calculate_total_cost(quote)
            if (
                verify_quotation(quote, q_total) or not quote.payment_terms
                or any(item.findings for item in v_research)
                or compare_delivery(quote, request.maximum_delivery_days)
                or (details and compare_specifications(quote, details.specifications))
                or (details and inventory and compare_quote_scope(
                    quote, details.item_description, inventory.external_quantity_needed,
                ))
                or alloc.allocated_quantity < quote.min_order_qty
                or (quote.available_stock is not None and alloc.allocated_quantity > quote.available_stock)
            ):
                reject(Reason.VENDOR_INELIGIBLE, "A selected split quote has unresolved eligibility checks.")

            cand = candidate_from_quote(
                quote,
                requested_quantity=(expected_qty or split_plan.total_requested_quantity),
            )
            _sub, _tax, _ship, exp_alloc_total = _allocation_cost(cand, alloc.allocated_quantity)
            if (
                exp_alloc_total != alloc.total_cost
                or alloc.currency != quote.currency
                or any(
                    item.calculated_total != q_total or item.currency != quote.currency
                    or item.discrepancies or not item.payment_terms
                    for item in v_finance
                )
            ):
                reject(Reason.DETERMINISTIC_MISMATCH, "Split allocation terms do not match the calculated supplier quote.")
            computed_split_total += exp_alloc_total

        if not findings:
            if computed_split_total != split_plan.total_cost or split_plan.total_cost != proposal.amount:
                reject(Reason.DETERMINISTIC_MISMATCH, "Split proposal amount does not match the deterministic split plan.")
            total = split_plan.total_cost
    else:
        input_quotes = [quote for quote in request.quotes if quote.vendor_name.casefold() == vendor_key]
        finance_quotes = [quote for quote in finance.quotes if quote.vendor_name.casefold() == vendor_key] if finance else []
        research_quotes = [quote for quote in research.quotes if quote.vendor_name.casefold() == vendor_key] if research else []
        if len(input_quotes) != 1 or len(finance_quotes) != 1 or len(research_quotes) != 1:
            reject(Reason.VENDOR_INELIGIBLE, "The proposed vendor needs one verified quote across the procurement checks.")
        if len(input_quotes) == 1:
            quote = input_quotes[0]
            _, total = calculate_total_cost(quote)
            if (
                verify_quotation(quote, total) or not quote.payment_terms
                or any(item.findings for item in research_quotes)
                or compare_delivery(quote, request.maximum_delivery_days)
                or (details and compare_specifications(quote, details.specifications))
                or (details and inventory and compare_quote_scope(
                    quote, details.item_description, inventory.external_quantity_needed,
                ))
            ):
                reject(Reason.VENDOR_INELIGIBLE, "The selected quote has unresolved eligibility checks.")
            if total != proposal.amount or any(
                item.calculated_total != total or item.currency != quote.currency
                or item.discrepancies or not item.payment_terms
                for item in finance_quotes
            ):
                reject(Reason.DETERMINISTIC_MISMATCH, "Proposal terms do not match the calculated quote.")

    currency_set = {proposal.currency, *(quote.currency for quote in request.quotes)}
    if request.currency:
        currency_set.add(request.currency)
    if details and details.currency:
        currency_set.add(details.currency)
    report_budget = finance.budget if finance else None
    if report_budget:
        currency_set.add(report_budget.currency)
    if request.budget:
        currency_set.add(request.budget.currency)
    if len(currency_set) != 1:
        reject(Reason.CURRENCY_MISMATCH, "Quote, request, proposal and budget currencies must agree.")

    ceilings = []
    if request.budget:
        ceilings.append(request.budget.allocated_amount - request.budget.committed_amount)
    if details and details.budget_amount is not None:
        ceilings.append(details.budget_amount)
    if not ceilings or not report_budget or report_budget.status == "unknown":
        reject(Reason.BUDGET_UNVERIFIED, "A verified budget is required.")
    if report_budget:
        ceilings.append(report_budget.remaining_amount)
    if (report_budget and report_budget.status == "over_budget") or (
        ceilings and len(currency_set) == 1
        and (proposal.amount > min(ceilings) or (total is not None and total > min(ceilings)))
    ):
        reject(Reason.OVER_BUDGET, "The proposal exceeds the available purchase ceiling.")

    records = _vendor_records(request)
    if any(
        record.vendor_name.casefold() in target_vendor_keys and record.quote_valid_until is not None
        and record.quote_valid_until < request.assessment_date
        for record in records
    ):
        reject(Reason.QUOTE_EXPIRED, "The selected quotation is expired.")
    if total is not None:
        # Check policy thresholds on the actual order amount as well as any
        # higher amount already supplied to the coordinator.
        checks = evaluate_compliance(ComplianceEvaluationRequest(
            assessment_date=request.assessment_date,
            purchase_amount=max(total, request.purchase_amount or total),
            currency=proposal.currency,
            vendors=records,
            requirements=request.compliance_requirements,
            approvals=request.approvals,
        ))
        if compliance:
            checks.extend(compliance.findings)
        for item in checks:
            if item.vendor_name is not None and item.vendor_name.casefold() not in target_vendor_keys:
                continue
            if item.status != "pass":
                reason = Reason.VENDOR_INELIGIBLE if item.code == "vendor_status" else Reason.COMPLIANCE_FAILED
                reject(reason, "A required vendor or procurement compliance check did not pass.")

    if proposal.action == "create_mock_purchase_order":
        if is_split_plan and deterministic.split_plan is not None:
            expected_split_quotes = tuple(
                quote_for_review(request, alloc.vendor_name)
                for alloc in deterministic.split_plan.allocations
            )
            quotes_match = (
                approval is not None
                and approval.reviewed_quotes is not None
                and all(q is not None for q in expected_split_quotes)
                and approval.reviewed_quotes == expected_split_quotes
            )
        else:
            quotes_match = (
                approval is not None
                and approval.reviewed_quote == quote_for_review(request, proposal.vendor_name)
            )
        if approval is None or approval.status != "approved":
            reject(Reason.APPROVAL_REQUIRED, "An authenticated human approval is required for a mock purchase order.")
        elif (
            approval.reviewed_workflow_id != deterministic.workflow_run_id
            or not _terms_match(approval, proposal)
            or not quotes_match
        ):
            reject(Reason.APPROVAL_MISMATCH, "Human approval does not cover the current workflow and order terms.")

    return Decision(Status.BLOCK if findings else Status.ALLOW, tuple(findings.values()))
