"""Procurement Orchestrator: intake, inventory, delegation, approval, and mock PO."""

from __future__ import annotations

import asyncio
from decimal import Decimal
from typing import Any, Callable
from uuid import uuid4

import logfire

from app.agents.compliance import run_compliance_agent
from app.agents.finance import run_finance_agent
from app.agents.vendor_research import run_vendor_research
from app.core.config import Settings
from app.core.tracing import current_correlation_id, trace_inputs, trace_outputs, traceable
from app.schemas.compliance import (
    ComplianceEvaluationRequest,
    ComplianceEvaluationResponse,
    ComplianceFinding,
    ComplianceVendor,
)
from app.schemas.finance import (
    BudgetSnapshot,
    FinanceEvaluationRequest,
    FinanceEvaluationResponse,
    VendorQuote,
)
from app.schemas.procurement import (
    HumanApprovalGate,
    InventoryAssessment,
    MockPurchaseOrder,
    PreviousOrderMatch,
    ProcurementEvaluationRequest,
    ProcurementEvaluationResponse,
    PurchaseRequestDetails,
    SplitPlan,
    VendorExclusionReason,
)
from app.schemas.vendor_research import ResearchQuote, VendorResearchRequest, VendorResearchResponse
from app.tools.split_optimizer import candidate_from_quote, solve_split_procurement
from app.guardrails.policy import ProcurementProposal, validate_procurement_proposal
from app.guardrails.results import Status
from app.guardrails.runtime import GuardrailInputError, screen_model_text
from app.tools.orchestrator import (
    check_inventory,
    delegate_task,
    extract_request_details,
    search_previous_orders,
)


def _merge_compliance_vendor_data(request: ProcurementEvaluationRequest) -> list[ComplianceVendor]:
    """Join supplied vendor facts to quote dates, warranty, and source references."""
    supplied = {vendor.vendor_name.casefold(): vendor.model_dump() for vendor in request.vendor_records}
    merged: list[ComplianceVendor] = []
    for quote in request.quotes:
        vendor_data = supplied.get(quote.vendor_name.casefold(), {"vendor_name": quote.vendor_name})
        vendor_data["vendor_name"] = quote.vendor_name
        for field in (
            "quote_valid_until",
            "quote_evidence_reference",
            "warranty_months",
            "warranty_evidence_reference",
        ):
            quote_value = getattr(quote, field)
            if quote_value is not None:
                vendor_data[field] = quote_value
        merged.append(ComplianceVendor.model_validate(vendor_data))
    return merged


def _choose_provisional_vendor(
    *,
    finance_report: FinanceEvaluationResponse,
    compliance_report: ComplianceEvaluationResponse,
    research_report: VendorResearchResponse,
) -> str | None:
    """Choose the cheapest fully evidenced quote that passes the supplied checks."""
    budget = finance_report.budget
    if budget is None or budget.status != "within_budget":
        return None

    global_findings = [finding for finding in compliance_report.findings if finding.vendor_name is None]
    if any(finding.status != "pass" for finding in global_findings):
        return None

    findings_by_vendor: dict[str, list[ComplianceFinding]] = {}
    for finding in compliance_report.findings:
        if finding.vendor_name:
            findings_by_vendor.setdefault(finding.vendor_name.casefold(), []).append(finding)

    finance_by_vendor = {quote.vendor_name.casefold(): quote for quote in finance_report.quotes}
    research_by_vendor = {quote.vendor_name.casefold(): quote for quote in research_report.quotes}
    candidates: list[tuple[str, Decimal]] = []

    for key, quote in finance_by_vendor.items():
        if not findings_by_vendor.get(key) or any(
            finding.status != "pass" for finding in findings_by_vendor[key]
        ):
            continue
        if quote.discrepancies or not quote.payment_terms:
            continue
        research = research_by_vendor.get(key)
        if research is None or research.findings:
            continue
        if quote.currency != budget.currency or quote.calculated_total > budget.remaining_amount:
            continue
        candidates.append((quote.vendor_name, quote.calculated_total))

    return (
        min(candidates, key=lambda item: (item[1], item[0].casefold()))[0]
        if candidates
        else None
    )


def _format_split_vendor_label(plan: SplitPlan) -> str:
    parts = [f"{alloc.vendor_name} ({alloc.allocated_quantity}u)" for alloc in plan.allocations]
    label = "Split: " + " + ".join(parts)
    if len(label) <= 200:
        return label
    return f"Split Order ({len(plan.allocations)} vendors)"


def _collect_excluded_vendors(
    *,
    request: ProcurementEvaluationRequest,
    finance_report: FinanceEvaluationResponse,
    compliance_report: ComplianceEvaluationResponse,
    research_report: VendorResearchResponse,
) -> list[VendorExclusionReason]:
    """Collect exact, evidence-backed exclusion reasons for non-qualifying suppliers."""
    exclusions: list[VendorExclusionReason] = []
    seen: set[str] = set()
    budget = finance_report.budget
    req_quotes = {q.vendor_name.casefold(): q for q in request.quotes}
    fin_quotes = {q.vendor_name.casefold(): q for q in finance_report.quotes}
    res_quotes = {q.vendor_name.casefold(): q for q in research_report.quotes}

    for decision in compliance_report.vendor_decisions:
        key = decision.vendor_name.casefold()
        if decision.decision != "approved":
            seen.add(key)
            exclusions.append(
                VendorExclusionReason(
                    vendor_name=decision.vendor_name,
                    stage="compliance",
                    reason=decision.summary_reason,
                    evidence_references=decision.evidence_references,
                )
            )

    for key, f_quote in fin_quotes.items():
        if key in seen:
            continue
        req_quote = req_quotes.get(key)
        refs = [req_quote.quote_evidence_reference] if (req_quote and req_quote.quote_evidence_reference) else []
        reasons: list[str] = []
        if f_quote.discrepancies:
            reasons.extend(f_quote.discrepancies)
        if not f_quote.payment_terms:
            reasons.append("Missing verified payment terms.")
        if budget is None or f_quote.currency != budget.currency:
            reasons.append(f"Currency {f_quote.currency} does not match budget currency.")
        elif f_quote.calculated_total > budget.remaining_amount and (
            req_quote is None or req_quote.available_stock is None
        ):
            reasons.append(
                f"Quote total {f_quote.currency} {f_quote.calculated_total} exceeds remaining budget {budget.currency} {budget.remaining_amount}."
            )
        if reasons:
            seen.add(key)
            exclusions.append(
                VendorExclusionReason(
                    vendor_name=f_quote.vendor_name,
                    stage="finance",
                    reason=" ".join(reasons),
                    evidence_references=refs,
                )
            )

    for key, r_quote in res_quotes.items():
        if key in seen or not r_quote.findings:
            continue
        req_quote = req_quotes.get(key)
        refs = [
            ref
            for ref in (
                req_quote.quote_evidence_reference if req_quote else None,
                req_quote.delivery_evidence_reference if req_quote else None,
            )
            if ref
        ]
        seen.add(key)
        exclusions.append(
            VendorExclusionReason(
                vendor_name=r_quote.vendor_name,
                stage="vendor_research",
                reason=" ".join(r_quote.findings),
                evidence_references=list(dict.fromkeys(refs)),
            )
        )

    return exclusions


def _select_vendor_or_split(
    *,
    request: ProcurementEvaluationRequest,
    external_quantity_needed: int,
    finance_report: FinanceEvaluationResponse,
    compliance_report: ComplianceEvaluationResponse,
    research_report: VendorResearchResponse,
) -> tuple[str | None, Decimal | None, str | None, SplitPlan | None]:
    """Select the lowest-cost compliant single vendor, or solve an exact multi-vendor split."""
    budget = finance_report.budget
    if budget is None or budget.status != "within_budget":
        return None, None, None, None

    global_findings = [finding for finding in compliance_report.findings if finding.vendor_name is None]
    if any(finding.status != "pass" for finding in global_findings):
        return None, None, None, None

    findings_by_vendor: dict[str, list[ComplianceFinding]] = {}
    for finding in compliance_report.findings:
        if finding.vendor_name:
            findings_by_vendor.setdefault(finding.vendor_name.casefold(), []).append(finding)

    req_by_vendor = {q.vendor_name.casefold(): q for q in request.quotes}
    research_by_vendor = {quote.vendor_name.casefold(): quote for quote in research_report.quotes}

    single_candidates: list[tuple[str, Decimal, str]] = []
    split_eligible_quotes: list[ResearchQuote] = []

    for quote in finance_report.quotes:
        key = quote.vendor_name.casefold()
        if not findings_by_vendor.get(key) or any(
            finding.status != "pass" for finding in findings_by_vendor[key]
        ):
            continue
        if quote.discrepancies or not quote.payment_terms or quote.currency != budget.currency:
            continue
        research = research_by_vendor.get(key)
        if research is None or research.findings:
            continue

        req_quote = req_by_vendor.get(key)
        can_cover_full = (
            req_quote is None
            or (
                (req_quote.available_stock is None or req_quote.available_stock >= external_quantity_needed)
                and req_quote.min_order_qty <= external_quantity_needed
            )
        )
        if can_cover_full and quote.calculated_total <= budget.remaining_amount:
            single_candidates.append((quote.vendor_name, quote.calculated_total, quote.currency))
        if req_quote is not None and external_quantity_needed > 0:
            split_eligible_quotes.append(req_quote)

    if single_candidates:
        vendor_name, total_cost, currency = min(
            single_candidates, key=lambda item: (item[1], item[0].casefold())
        )
        return vendor_name, total_cost, currency, None

    if split_eligible_quotes and external_quantity_needed > 0:
        split_candidates = [
            candidate_from_quote(
                rq,
                requested_quantity=external_quantity_needed,
                reliability_percent=(rq.performance.reliability_score if rq.performance else None),
            )
            for rq in split_eligible_quotes
        ]
        plan = solve_split_procurement(
            split_candidates,
            requested_quantity=external_quantity_needed,
            budget_remaining=budget.remaining_amount,
            max_split_vendors=3,
        )
        if plan is not None:
            if plan.is_split:
                return _format_split_vendor_label(plan), plan.total_cost, plan.currency, plan
            sole = plan.allocations[0]
            return sole.vendor_name, sole.total_cost, plan.currency, None

    return None, None, None, None


def _response(
    *,
    request_id: str,
    details: PurchaseRequestDetails | None,
    intake_status: str,
    inventory: InventoryAssessment,
    previous_orders: list[PreviousOrderMatch],
    rationale: str,
    workflow_status: str,
    finance_report: FinanceEvaluationResponse | None = None,
    compliance_report: ComplianceEvaluationResponse | None = None,
    research_report: VendorResearchResponse | None = None,
    recommended_vendor: str | None = None,
    recommendation_status: str = "no_clear_candidate",
    split_plan: SplitPlan | None = None,
    excluded_vendors: list[VendorExclusionReason] | None = None,
    approval: HumanApprovalGate | None = None,
    mock_purchase_order: MockPurchaseOrder | None = None,
    agent_errors: list[str] | None = None,
    warnings: list[str] | None = None,
) -> ProcurementEvaluationResponse:
    approval = approval or HumanApprovalGate(
        status="not_requested", message="No supplier recommendation is ready for approval."
    )
    return ProcurementEvaluationResponse(
        purchase_request_id=request_id,
        request_details=details,
        intake_status=intake_status,
        inventory=inventory,
        previous_order_matches=previous_orders,
        finance=finance_report,
        compliance=compliance_report,
        vendor_research=research_report,
        recommended_vendor=recommended_vendor,
        recommendation_status=recommendation_status,
        split_plan=split_plan,
        excluded_vendors=excluded_vendors or [],
        workflow_status=workflow_status,
        approval=approval,
        mock_purchase_order=mock_purchase_order,
        agent_errors=agent_errors or [],
        warnings=warnings or [],
        requires_human_approval=approval.status == "pending",
        rationale=rationale,
    )


@traceable(
    name="Procurement Coordinator",
    run_type="chain",
    process_inputs=trace_inputs,
    process_outputs=trace_outputs,
    exceptions_to_handle=(Exception,),
)
async def run_procurement_coordinator(
    request: ProcurementEvaluationRequest,
    settings: Settings,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
    """Run the procurement workflow with supplied demo data and safe human gates."""
    if request.human_approval is not None:
        raise GuardrailInputError("Authenticated procurement review is unavailable")
    updates = {
        name: screen_model_text(value)
        for name in ("request_text", "policy_question", "contract_question")
        if (value := getattr(request, name)) is not None
    }
    request = request.model_copy(update=updates)
    request_id = request.purchase_request_id or f"PR-{uuid4().hex[:8].upper()}"
    with logfire.span(
        "procurement.coordinator",
        correlation_id=current_correlation_id() or "",
        quotes_supplied=len(request.quotes),
    ) as span:
        response = await _run_procurement_coordinator_impl(
            request, settings, request_id, on_event=on_event
        )
        span.set_attribute("workflow_status", response.workflow_status)
        span.set_attribute("recommended_vendor_present", bool(response.recommended_vendor))
        span.set_attribute("agent_errors_count", len(response.agent_errors))
        return response


async def _run_procurement_coordinator_impl(
    request: ProcurementEvaluationRequest,
    settings: Settings,
    request_id: str,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
    def emit(event: dict[str, Any]) -> None:
        if on_event is not None:
            on_event(event)

    warnings: list[str] = []

    if request.request_details:
        details = request.request_details
        if request.request_text:
            warnings.append("Structured request_details were used; request_text was not parsed again.")
    else:
        details = await extract_request_details(request.request_text or "", settings)

    previous_orders = search_previous_orders(details.item_description, request.previous_orders)
    missing = []
    if not details.item_description:
        missing.append("item or product")
    if details.quantity is None:
        missing.append("quantity")
    if missing:
        inventory = check_inventory(details, request.inventory_snapshot)
        return _response(
            request_id=request_id,
            details=details,
            intake_status="clarification_required",
            inventory=inventory,
            previous_orders=previous_orders,
            workflow_status="clarification_required",
            rationale="The request is missing: " + ", ".join(missing) + ". Provide these details to continue.",
            warnings=warnings,
        )

    inventory = check_inventory(details, request.inventory_snapshot)
    emit(
        {
            "type": "stage",
            "node": "inventory",
            "status": "done" if inventory.status in {"sufficient", "partial"} else "attention",
            "message": inventory.message,
        }
    )
    if inventory.status == "sufficient":
        return _response(
            request_id=request_id,
            details=details,
            intake_status="ready",
            inventory=inventory,
            previous_orders=previous_orders,
            workflow_status="internal_inventory_available",
            rationale="Available inventory covers the request; supplier sourcing was skipped.",
            warnings=warnings,
        )

    if inventory.status == "unavailable":
        warnings.append("Inventory could not be verified from the supplied snapshot.")
    elif inventory.status == "item_mismatch":
        warnings.append("Inventory item did not match the request; verify the SKU before using this result.")
    elif inventory.external_quantity_needed:
        warnings.append(
            f"Supplier quotes should cover the {inventory.external_quantity_needed}-unit external shortfall."
        )

    if not request.quotes:
        return _response(
            request_id=request_id,
            details=details,
            intake_status="ready",
            inventory=inventory,
            previous_orders=previous_orders,
            workflow_status="awaiting_supplier_quotes",
            rationale="Inventory shows an external sourcing need, but no supplier quotes were supplied.",
            warnings=warnings,
        )

    budget = request.budget
    if budget is None and details.budget_amount is not None:
        budget = BudgetSnapshot(
            currency=(
                details.currency
                or request.currency
                or (request.quotes[0].currency if request.quotes else "USD")
            ),
            allocated_amount=details.budget_amount,
            committed_amount=Decimal("0.00"),
        )
        warnings.append(
            "Finance used the request's stated budget as a purchase ceiling; existing commitments were not supplied."
        )

    finance_request = FinanceEvaluationRequest(
        purchase_request_id=request_id,
        budget=budget,
        quotes=[VendorQuote.model_validate(quote.model_dump()) for quote in request.quotes],
    )
    compliance_request = ComplianceEvaluationRequest(
        purchase_request_id=request_id,
        assessment_date=request.assessment_date,
        purchase_amount=request.purchase_amount,
        currency=(
            request.currency
            or details.currency
            or (budget.currency if budget else None)
            or (request.quotes[0].currency if request.quotes else "USD")
        ),
        vendors=_merge_compliance_vendor_data(request),
        requirements=request.compliance_requirements,
        approvals=request.approvals,
        policy_question=request.policy_question,
        contract_question=request.contract_question,
    )
    research_request = VendorResearchRequest(
        purchase_request_id=request_id,
        requested_item_description=details.item_description,
        requested_quantity=(
            inventory.external_quantity_needed
            if inventory.status == "partial"
            else details.quantity
        ),
        required_specifications=details.specifications,
        maximum_delivery_days=request.maximum_delivery_days,
        minimum_orders_for_reliability=request.minimum_orders_for_reliability,
        price_outlier_threshold_percent=request.price_outlier_threshold_percent,
        quotes=request.quotes,
    )

    emit(
        {
            "type": "stage",
            "node": "specialists",
            "status": "running",
            "message": f"Running Finance, Compliance & Vendor Research on {len(request.quotes)} supplier offers…",
        }
    )

    def _on_agent_done(result) -> None:
        emit(
            {
                "type": "agent",
                "agent": result.agent_name,
                "status": "error" if result.error else "done",
                "message": result.error or f"{result.agent_name} completed checks",
            }
        )

    delegated = await asyncio.gather(
        delegate_task("Finance Agent", run_finance_agent(finance_request, settings), on_done=_on_agent_done),
        delegate_task("Compliance Agent", run_compliance_agent(compliance_request, settings), on_done=_on_agent_done),
        delegate_task("Vendor Research Agent", asyncio.to_thread(run_vendor_research, research_request), on_done=_on_agent_done),
    )
    finance_result, compliance_result, research_result = delegated
    finance_report = finance_result.value
    compliance_report = compliance_result.value
    research_report = research_result.value
    agent_errors = [result.error for result in delegated if result.error]

    # If only optional RAG searches failed, rerun the rule checks without those searches.
    if compliance_report is None and (request.policy_question or request.contract_question):
        fallback_request = compliance_request.model_copy(
            update={"policy_question": None, "contract_question": None}
        )
        fallback = await delegate_task(
            "Compliance Agent fallback", run_compliance_agent(fallback_request, settings)
        )
        compliance_report = fallback.value
        if compliance_report:
            agent_errors = [
                error for error in agent_errors if not error.startswith("Compliance Agent failed")
            ]
            warnings.append(
                "Policy or contract search failed; compliance rule checks continued without RAG evidence."
            )

    if finance_report is None or compliance_report is None or research_report is None:
        return _response(
            request_id=request_id,
            details=details,
            intake_status="ready",
            inventory=inventory,
            previous_orders=previous_orders,
            workflow_status="specialist_failure",
            rationale="At least one specialist could not finish. Review the errors and retry before choosing a supplier.",
            finance_report=finance_report,
            compliance_report=compliance_report,
            research_report=research_report,
            agent_errors=agent_errors,
            warnings=warnings,
        )

    excluded_vendors = _collect_excluded_vendors(
        request=request,
        finance_report=finance_report,
        compliance_report=compliance_report,
        research_report=research_report,
    )
    external_needed = (
        inventory.external_quantity_needed
        if inventory.status == "partial" and inventory.external_quantity_needed is not None
        else (details.quantity or 0)
    )
    recommended_vendor, selected_total, selected_currency, split_plan = _select_vendor_or_split(
        request=request,
        external_quantity_needed=external_needed,
        finance_report=finance_report,
        compliance_report=compliance_report,
        research_report=research_report,
    )
    if recommended_vendor and inventory.status != "partial":
        warnings.append("A supplier recommendation is blocked until inventory is verified for the requested item.")
        recommended_vendor = None
        split_plan = None

    if not recommended_vendor or selected_total is None or selected_currency is None:
        return _response(
            request_id=request_id,
            details=details,
            intake_status="ready",
            inventory=inventory,
            previous_orders=previous_orders,
            workflow_status="specialists_complete",
            rationale="No quote or split allocation passed all supplied budget and compliance checks with verified inventory and evidence.",
            finance_report=finance_report,
            compliance_report=compliance_report,
            research_report=research_report,
            excluded_vendors=excluded_vendors,
            agent_errors=agent_errors,
            warnings=warnings,
        )

    rationale = (
        f"{split_plan.summary} Ready for authorized review."
        if split_plan is not None and split_plan.is_split
        else "A provisional recommendation is ready for authorized review."
    )
    recommendation = _response(
        request_id=request_id,
        details=details,
        intake_status="ready",
        inventory=inventory,
        previous_orders=previous_orders,
        workflow_status="awaiting_human_approval",
        rationale=rationale,
        finance_report=finance_report,
        compliance_report=compliance_report,
        research_report=research_report,
        recommended_vendor=recommended_vendor,
        recommendation_status="provisional_for_human_review",
        split_plan=split_plan,
        excluded_vendors=excluded_vendors,
        approval=HumanApprovalGate(status="pending", message="Authenticated procurement review is unavailable."),
        agent_errors=agent_errors,
        warnings=warnings,
    )
    proposal = ProcurementProposal(
        action="recommend_vendor",
        purchase_request_id=request_id,
        vendor_name=recommended_vendor,
        amount=selected_total,
        currency=selected_currency,
    )
    checked = validate_procurement_proposal(proposal, request, recommendation)
    if checked.status == Status.ALLOW:
        return recommendation
    return _response(
        request_id=request_id, details=details, intake_status="ready", inventory=inventory,
        previous_orders=previous_orders, workflow_status="specialists_complete",
        rationale="No recommendation passed the procurement safety checks.",
        finance_report=finance_report, compliance_report=compliance_report,
        research_report=research_report, excluded_vendors=excluded_vendors,
        agent_errors=agent_errors, warnings=warnings,
    )
