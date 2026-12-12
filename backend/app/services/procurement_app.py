from __future__ import annotations

import asyncio
import json
from datetime import date
from decimal import Decimal
from typing import Any, Callable
from uuid import UUID, uuid4

import logfire
from fastapi import HTTPException
from sqlalchemy import text

from app.core.tracing import current_correlation_id
from sqlalchemy.exc import SQLAlchemyError

from app.agents.procurement import run_procurement_coordinator
from app.core.config import get_settings
from app.db.session import get_engine
from app.guardrails.policy import (
    ProcurementProposal,
    RecordedApproval,
    quote_for_review,
    validate_procurement_proposal,
)
from app.guardrails.results import Status
from app.schemas.application import ReviewerDecisionInput, WorkflowApprovalInput
from app.schemas.auth import ReviewerUser
from app.schemas.compliance import ComplianceRequirements, ComplianceVendor
from app.schemas.finance import BudgetSnapshot
from app.schemas.procurement import (
    HumanApprovalGate,
    InventorySnapshot,
    MockPurchaseOrder,
    ProcurementEvaluationRequest,
    ProcurementEvaluationResponse,
    PurchaseRequestDetails,
)
from app.schemas.sourcing import Candidate, OfferTerms, ResumeInput
from app.schemas.vendor_research import ResearchQuote
from app.services.sourcing import discover, quote_values


def _map_compliance_status(vendor_status: str) -> str:
    value = str(vendor_status).strip().casefold()
    if value in {"active", "approved", "preferred"}:
        return "active"
    if value in {"inactive", "suspended", "restricted"}:
        return value
    return "unknown"


def _compute_missing_requirements(
    response: ProcurementEvaluationResponse,
    accepted: list[Candidate],
    pending: list[Candidate],
) -> list[str]:
    missing: list[str] = []
    if response.intake_status == "clarification_required":
        missing.append("request_clarification")
    if response.inventory.status in {"unavailable", "item_mismatch"}:
        missing.append("inventory_confirmation")
    if response.workflow_status in {"awaiting_supplier_quotes", "specialists_complete"} and (
        len(accepted) < 2 or pending
    ):
        missing.append("supplier_quotes")
    return missing


def load_inputs(
    connection, request_id: str, decision: WorkflowApprovalInput
) -> tuple[ProcurementEvaluationRequest, list[Candidate], list[Candidate]]:
    """Load a saved request, inventory snapshot, and discovered/verified supplier offers."""
    request_row = connection.execute(
        text("SELECT payload FROM public.purchase_requests WHERE request_id=:id"),
        {"id": request_id},
    ).mappings().first()
    if request_row is None:
        raise HTTPException(status_code=404, detail="Purchase request not found in the database")

    request_data = dict(request_row["payload"])
    quantity = int(request_data["quantity"])
    inventory_row = connection.execute(
        text(
            """SELECT payload FROM public.inventory_items
            WHERE lower(product_name)=lower(:item_name) ORDER BY updated_at DESC LIMIT 1"""
        ),
        {"item_name": request_data["itemName"]},
    ).mappings().first()

    inventory_snapshot = None
    if inventory_row:
        inventory_data = dict(inventory_row["payload"])
        inventory_snapshot = InventorySnapshot(
            item_description=inventory_data["productName"],
            on_hand_quantity=inventory_data["availableQuantity"],
            reserved_quantity=inventory_data["reservedQuantity"],
            evidence_reference=inventory_data.get("evidenceReference"),
        )

    effective_quote_qty = quantity
    if inventory_snapshot and inventory_snapshot.evidence_reference:
        free_stock = max(0, inventory_snapshot.on_hand_quantity - inventory_snapshot.reserved_quantity)
        if 0 < free_stock < quantity:
            effective_quote_qty = quantity - free_stock

    accepted, pending, statuses, totals, vendor_perf, total_matched = discover(
        connection, request_data, effective_quote_qty
    )

    specs = request_data.get("specifications") or []
    if isinstance(specs, str):
        specs = [item.strip() for item in specs.split(",") if item.strip()]

    details = PurchaseRequestDetails(
        item_description=request_data["itemName"],
        quantity=quantity,
        budget_amount=request_data.get("estimatedTotalCost"),
        currency=request_data.get("currency", "USD"),
        specifications=specs,
        deadline=request_data.get("requiredDeliveryDate"),
    )

    quotes: list[ResearchQuote] = []
    vendor_records: list[ComplianceVendor] = []
    seen_vendors: set[str] = set()
    for candidate in accepted:
        q_data = quote_values(
            candidate,
            totals.get(candidate.key),
            requested_quantity=effective_quote_qty,
            performance=vendor_perf.get(candidate.vendor_id),
        )
        quotes.append(ResearchQuote(**q_data))
        vendor_key = candidate.vendor_name.casefold()
        if vendor_key not in seen_vendors:
            seen_vendors.add(vendor_key)
            vendor_records.append(
                ComplianceVendor(
                    vendor_name=candidate.vendor_name,
                    status=_map_compliance_status(statuses.get(candidate.vendor_id, "unknown")),
                    status_evidence_reference=f"vendor-record:{candidate.vendor_id}",
                    quote_valid_until=candidate.terms.validUntil,
                    quote_evidence_reference=candidate.terms.source,
                    warranty_months=candidate.terms.warrantyMonths,
                    warranty_evidence_reference=(
                        candidate.terms.source if candidate.terms.warrantyMonths is not None else None
                    ),
                )
            )

    estimated_total = Decimal(str(request_data["estimatedTotalCost"]))
    deadline_days = None
    if request_data.get("requiredDeliveryDate"):
        deadline = date.fromisoformat(str(request_data["requiredDeliveryDate"]))
        deadline_days = max(0, (deadline - date.today()).days)

    currency = request_data.get("currency", "INR")
    procurement_request = ProcurementEvaluationRequest(
        purchase_request_id=request_id,
        request_details=details,
        assessment_date=date.today(),
        purchase_amount=estimated_total,
        currency=currency,
        budget=BudgetSnapshot(
            currency=currency,
            allocated_amount=estimated_total,
            committed_amount=Decimal("0.00"),
        ),
        inventory_snapshot=inventory_snapshot,
        quotes=quotes,
        vendor_records=vendor_records,
        compliance_requirements=ComplianceRequirements(
            policy_reference="DEMO-BASELINE",
            minimum_bid_count=2,
        ),
        maximum_delivery_days=deadline_days,
    )
    return procurement_request, accepted, pending


def _persist_run(
    connection,
    request: ProcurementEvaluationRequest,
    response: ProcurementEvaluationResponse,
    reviewed_run: str | None = None,
) -> ProcurementEvaluationResponse:
    workflow_id = f"WF-{date.today().year}-{uuid4().hex[:8].upper()}"
    updated = response.model_copy(update={"workflow_run_id": workflow_id})
    connection.execute(
        text(
            """INSERT INTO public.procurement_workflows
            (workflow_id, request_id, status, request_payload, response_payload, reviewed_run)
            VALUES (:id, :request_id, :s, CAST(:input AS jsonb),
             CAST(:output AS jsonb), :review)"""
        ),
        {
            "id": workflow_id,
            "request_id": request.purchase_request_id,
            "s": updated.workflow_status,
            "input": json.dumps(request.model_dump(mode="json"), default=str),
            "output": json.dumps(updated.model_dump(mode="json"), default=str),
            "review": reviewed_run,
        },
    )
    return updated


def evaluate_saved(
    connection,
    request_id: str,
    decision: WorkflowApprovalInput,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
    """Evaluate and persist a saved request without authorizing an order."""
    with logfire.span(
        "procurement.evaluate_saved",
        correlation_id=current_correlation_id() or "",
        approval_decision_supplied=decision.human_approval is not None,
    ) as span:
        result = _evaluate_saved_impl(connection, request_id, decision, on_event=on_event)
        span.set_attribute("workflow_status", result.workflow_status)
        span.set_attribute("recommended_vendor_present", bool(result.recommended_vendor))
        return result


def _evaluate_saved_impl(
    connection,
    request_id: str,
    decision: WorkflowApprovalInput,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
    if decision.human_approval is not None:
        raise HTTPException(status_code=403, detail="Authenticated procurement review is unavailable")

    def emit(event: dict[str, Any]) -> None:
        if on_event is not None:
            on_event(event)

    emit(
        {
            "type": "stage",
            "node": "intake",
            "status": "running",
            "message": f"Loading saved request {request_id}…",
        }
    )
    request_row = connection.execute(
        text("SELECT payload FROM public.purchase_requests WHERE request_id=:id"),
        {"id": request_id},
    ).mappings().first()
    if request_row is None:
        raise HTTPException(status_code=404, detail="Purchase request not found in the database")

    latest = connection.execute(
        text(
            """SELECT workflow_id, status, request_payload, response_payload, reviewed_run
            FROM public.procurement_workflows
            WHERE request_id=:request_id ORDER BY created_at DESC LIMIT 1"""
        ),
        {"request_id": request_id},
    ).mappings().first()

    if not decision.force and latest is not None:
        if latest["status"] in {"mock_purchase_order_created", "approval_rejected"}:
            raise HTTPException(status_code=403, detail="Authenticated procurement review is unavailable")
        if latest["status"] in {"awaiting_human_approval", "internal_inventory_available"}:
            return ProcurementEvaluationResponse.model_validate(latest["response_payload"])

    emit(
        {
            "type": "stage",
            "node": "sourcing",
            "status": "running",
            "message": "Searching Indian supplier directory & verified offers…",
        }
    )
    agent_request, accepted, pending = load_inputs(connection, request_id, decision)
    emit(
        {
            "type": "stage",
            "node": "sourcing",
            "status": "done" if accepted else "attention",
            "message": f"Discovered {len(accepted)} verified offers ({len(pending)} needing confirmation)",
        }
    )
    response = asyncio.run(
        run_procurement_coordinator(agent_request, get_settings(), on_event=on_event)
    )
    missing_requirements = _compute_missing_requirements(response, accepted, pending)
    needs_inline_data = response.workflow_status in {
        "clarification_required",
        "awaiting_supplier_quotes",
        "specialists_complete",
    }
    enriched = response.model_copy(
        update={
            "pending_candidates": pending if needs_inline_data else [],
            "missing_requirements": missing_requirements,
        }
    )
    return _persist_run(connection, agent_request, enriched)


def review_saved_workflow(
    connection,
    request_id: str,
    review_input: ReviewerDecisionInput,
    reviewer: ReviewerUser,
) -> ProcurementEvaluationResponse:
    """Authenticate, re-verify guardrails, consume the pending run once, and persist review/PO."""
    with logfire.span(
        "procurement.review_saved_workflow",
        correlation_id=current_correlation_id() or "",
        decision=review_input.decision,
        reviewer_role=reviewer.role,
    ):
        request_row = connection.execute(
            text("SELECT payload FROM public.purchase_requests WHERE request_id=:id FOR UPDATE"),
            {"id": request_id},
        ).mappings().first()
        if request_row is None:
            raise HTTPException(status_code=404, detail="Purchase request not found in the database")

        latest = connection.execute(
            text(
                """SELECT workflow_id, status, request_payload, response_payload, reviewed_run
                FROM public.procurement_workflows
                WHERE request_id=:request_id ORDER BY created_at DESC LIMIT 1"""
            ),
            {"request_id": request_id},
        ).mappings().first()

        if latest is not None and latest["reviewed_run"] == review_input.workflow_id:
            existing_approval = connection.execute(
                text("SELECT reviewer_id, decision FROM public.procurement_approvals WHERE workflow_id=:wf"),
                {"wf": review_input.workflow_id},
            ).mappings().first()
            if (
                existing_approval is not None
                and existing_approval["reviewer_id"] == reviewer.reviewer_id
                and existing_approval["decision"] == review_input.decision
            ):
                return ProcurementEvaluationResponse.model_validate(latest["response_payload"])
            raise HTTPException(status_code=409, detail="This workflow run has already been decided")

        if latest is None or latest["workflow_id"] != review_input.workflow_id:
            raise HTTPException(
                status_code=409,
                detail="Workflow run does not match the latest pending recommendation; refresh before deciding",
            )

        reviewed_response = ProcurementEvaluationResponse.model_validate(latest["response_payload"])
        reviewed_request = ProcurementEvaluationRequest.model_validate(latest["request_payload"])
        if (
            reviewed_response.workflow_status != "awaiting_human_approval"
            or not reviewed_response.recommended_vendor
        ):
            raise HTTPException(
                status_code=409,
                detail="Only a recommendation awaiting human approval can be decided",
            )

        recommended_vendor = reviewed_response.recommended_vendor
        split_plan = (
            reviewed_response.split_plan
            if reviewed_response.split_plan is not None and reviewed_response.split_plan.is_split
            else None
        )
        if split_plan is not None:
            amount = split_plan.total_cost
            currency = split_plan.currency
            split_quotes = [quote_for_review(reviewed_request, alloc.vendor_name) for alloc in split_plan.allocations]
            if any(q is None for q in split_quotes):
                raise HTTPException(status_code=409, detail="Could not bind reviewed quotes for split order")
            primary_quote = split_quotes[0]
            reviewed_quotes_tuple = tuple(q for q in split_quotes if q is not None)
        else:
            fin_quote = (
                next((q for q in reviewed_response.finance.quotes if q.vendor_name == recommended_vendor), None)
                if reviewed_response.finance
                else None
            )
            if fin_quote is None:
                raise HTTPException(status_code=409, detail="Financial summary for recommended vendor is missing")
            amount = fin_quote.calculated_total
            currency = fin_quote.currency
            primary_quote = quote_for_review(reviewed_request, recommended_vendor)
            if primary_quote is None:
                raise HTTPException(status_code=409, detail="Could not bind reviewed vendor quotation")
            reviewed_quotes_tuple = None

        fresh_request, _, fresh_pending = load_inputs(connection, request_id, WorkflowApprovalInput())
        recorded_approval = RecordedApproval(
            purchase_request_id=request_id,
            vendor_name=recommended_vendor,
            amount=amount,
            currency=currency,
            reviewed_workflow_id=review_input.workflow_id,
            status=review_input.decision,
            reviewed_quote=primary_quote,
            reviewed_quotes=reviewed_quotes_tuple,
        )
        proposal = ProcurementProposal(
            action="create_mock_purchase_order",
            purchase_request_id=request_id,
            vendor_name=recommended_vendor,
            amount=amount,
            currency=currency,
        )

        if review_input.decision == "approved":
            guard_result = validate_procurement_proposal(
                proposal,
                fresh_request,
                reviewed_response,
                approval=recorded_approval,
            )
            if guard_result.status != Status.ALLOW:
                target_names = (
                    {alloc.vendor_name.casefold() for alloc in split_plan.allocations}
                    if split_plan is not None
                    else {recommended_vendor.casefold()}
                )
                pending_reasons = [
                    f"{cand.vendor_name}: {cand.reason}"
                    for cand in fresh_pending
                    if cand.vendor_name.casefold() in target_names and cand.reason
                ]
                if pending_reasons:
                    detail = (
                        f"Selected offer is no longer eligible ({'; '.join(pending_reasons)}). "
                        "Re-evaluate this request to refresh eligible suppliers."
                    )
                else:
                    detail = (
                        guard_result.findings[0].message
                        if guard_result.findings
                        else "Procurement terms changed since review"
                    )
                raise HTTPException(status_code=409, detail=detail)

        already_consumed = connection.execute(
            text("SELECT 1 FROM public.procurement_approvals WHERE workflow_id=:wf"),
            {"wf": review_input.workflow_id},
        ).first()
        if already_consumed is not None:
            raise HTTPException(status_code=409, detail="This workflow run has already been decided")

        approval_id = f"APR-{date.today().year}-{uuid4().hex[:8].upper()}"
        connection.execute(
            text(
                """INSERT INTO public.procurement_approvals
                (approval_id, workflow_id, request_id, reviewer_id, reviewer_email,
                 reviewer_role, decision, vendor_name, amount, currency, notes)
                VALUES (:approval_id, :workflow_id, :request_id, :reviewer_id, :reviewer_email,
                 :reviewer_role, :decision, :vendor_name, :amount, :currency, :notes)"""
            ),
            {
                "approval_id": approval_id,
                "workflow_id": review_input.workflow_id,
                "request_id": request_id,
                "reviewer_id": reviewer.reviewer_id,
                "reviewer_email": reviewer.email,
                "reviewer_role": reviewer.role,
                "decision": review_input.decision,
                "vendor_name": recommended_vendor,
                "amount": amount,
                "currency": currency,
                "notes": review_input.notes.strip(),
            },
        )

        if review_input.decision == "approved":
            mock_po = MockPurchaseOrder(
                order_id=f"PO-{date.today().year}-{uuid4().hex[:6].upper()}",
                purchase_request_id=request_id,
                vendor_name=recommended_vendor,
                amount=amount,
                currency=currency,
                status="mock_created",
                is_split=bool(split_plan is not None),
                allocations=(split_plan.allocations if split_plan is not None else []),
            )
            final_response = reviewed_response.model_copy(
                update={
                    "workflow_status": "mock_purchase_order_created",
                    "requires_human_approval": False,
                    "approval": HumanApprovalGate(
                        status="approved",
                        message=f"Approved by {reviewer.full_name} ({reviewer.role}).",
                    ),
                    "mock_purchase_order": mock_po,
                }
            )
            new_req_status = "PO Generated"
            new_req_notes = f"Approved by {reviewer.full_name} ({mock_po.order_id})."
        else:
            final_response = reviewed_response.model_copy(
                update={
                    "workflow_status": "approval_rejected",
                    "requires_human_approval": False,
                    "approval": HumanApprovalGate(
                        status="rejected",
                        message=f"Rejected by {reviewer.full_name} ({reviewer.role}).",
                    ),
                    "mock_purchase_order": None,
                }
            )
            new_req_status = "Rejected"
            new_req_notes = f"Recommendation rejected by {reviewer.full_name}."

        req_payload = dict(request_row["payload"])
        req_payload["status"] = new_req_status
        req_payload["statusNotes"] = new_req_notes
        connection.execute(
            text(
                """UPDATE public.purchase_requests
                SET status=:status, status_notes=:notes,
                    payload=CAST(:payload AS jsonb), updated_at=now()
                WHERE request_id=:id"""
            ),
            {
                "id": request_id,
                "status": new_req_status,
                "notes": new_req_notes,
                "payload": json.dumps(req_payload, default=str),
            },
        )
        return _persist_run(
            connection,
            fresh_request,
            final_response,
            reviewed_run=review_input.workflow_id,
        )


def _upsert_inventory_stock(connection, request_data: dict, available_stock: int, ref: str) -> None:
    item_name = request_data["itemName"]
    existing = connection.execute(
        text(
            """SELECT sku, payload FROM public.inventory_items
            WHERE lower(product_name)=lower(:item_name) ORDER BY updated_at DESC LIMIT 1"""
        ),
        {"item_name": item_name},
    ).mappings().first()
    evidence = f"confirmed:{ref}"
    if existing:
        payload = dict(existing["payload"])
        reserved = int(payload.get("reservedQuantity", 0))
        effective_available = max(available_stock, reserved)
        payload.update(
            {
                "availableQuantity": effective_available,
                "evidenceReference": evidence,
                "lastUpdated": date.today().isoformat(),
            }
        )
        connection.execute(
            text(
                """UPDATE public.inventory_items
                SET available_quantity=:available, evidence_reference=:evidence,
                    payload=CAST(:payload AS jsonb), updated_at=now()
                WHERE sku=:sku"""
            ),
            {
                "sku": existing["sku"],
                "available": effective_available,
                "evidence": evidence,
                "payload": json.dumps(payload, default=str),
            },
        )
        return

    sku = f"INV-{uuid4().hex[:8].upper()}"
    payload = {
        "id": f"INV-{sku}",
        "sku": sku,
        "productName": item_name,
        "category": request_data.get("category", "Other"),
        "description": request_data.get("description") or item_name,
        "unitOfMeasurement": "Units",
        "availableQuantity": available_stock,
        "reservedQuantity": 0,
        "minimumStockLevel": 0,
        "unitPrice": float(request_data.get("estimatedUnitPrice", 0)),
        "storageLocation": request_data.get("deliveryLocation") or "Primary Stockroom",
        "supplierName": "",
        "evidenceReference": evidence,
        "lastUpdated": date.today().isoformat(),
    }
    connection.execute(
        text(
            """INSERT INTO public.inventory_items
            (sku, product_name, category, description, unit_of_measurement,
             available_quantity, reserved_quantity, minimum_stock_level, unit_price,
             storage_location, supplier_name, evidence_reference, payload)
            VALUES (:sku, :name, :category, :description, 'Units',
             :available, 0, 0, :price, :location, '', :evidence, CAST(:payload AS jsonb))"""
        ),
        {
            "sku": sku,
            "name": item_name,
            "category": payload["category"],
            "description": payload["description"],
            "available": available_stock,
            "price": Decimal(str(payload["unitPrice"])),
            "location": payload["storageLocation"],
            "evidence": evidence,
            "payload": json.dumps(payload, default=str),
        },
    )


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
        return True
    except ValueError:
        return False


def _save_verified_quote_for_request(
    connection,
    *,
    request_id: str,
    request_data: dict,
    vendor_id: str,
    vendor_name: str,
    terms: OfferTerms,
    reference: str,
    reusable: bool,
) -> None:
    if (
        terms.unitPrice is None
        or terms.quantity is None
        or terms.tax is None
        or terms.shipping is None
        or terms.deliveryDays is None
        or not terms.paymentTerms
        or terms.validUntil is None
        or not terms.currency
        or not terms.source
    ):
        raise HTTPException(
            status_code=422,
            detail="Complete unit price, quantity, tax, shipping, delivery days, payment terms, validity date, currency, and evidence source.",
        )

    total = (Decimal(terms.quantity) * terms.unitPrice + terms.tax + terms.shipping).quantize(
        Decimal("0.01")
    )
    quote_id = f"QT-{uuid4().hex[:10].upper()}"
    record_id = str(uuid4())
    item_name = request_data["itemName"]
    payload = {
        "id": quote_id,
        "quoteId": quote_id,
        "referenceNumber": reference,
        "vendorId": vendor_id,
        "vendorName": vendor_name,
        "requestId": request_id,
        "requestTitle": request_data.get("title", ""),
        "productDetails": terms.specifications or item_name,
        "specifications": terms.specifications or item_name,
        "deliveryLocation": terms.location or "",
        "confirmedStock": terms.stock,
        "quantity": terms.quantity,
        "unitPrice": float(terms.unitPrice),
        "tax": float(terms.tax),
        "deliveryCharges": float(terms.shipping),
        "totalAmount": float(total),
        "deliveryDays": terms.deliveryDays,
        "paymentTerms": terms.paymentTerms,
        "submissionDate": date.today().isoformat(),
        "validityDate": terms.validUntil.isoformat(),
        "fileName": terms.source,
        "fileSizeKb": 0,
        "warrantyMonths": terms.warrantyMonths,
        "currency": terms.currency,
        "status": "Verified",
        "evidenceReference": terms.source,
    }
    connection.execute(
        text(
            """INSERT INTO public.supplier_quotes
            (id, quote_id, reference_number, request_id, vendor_id, vendor_name,
             item_name, quantity, unit_price, tax_amount, shipping_amount,
             total_amount, currency, submission_date, validity_date, delivery_days,
             payment_terms, warranty_months, file_name, evidence_reference, status, payload)
            VALUES (:id, :quote_id, :reference, :request_id, :vendor_id, :vendor_name,
             :item_name, :quantity, :unit_price, :tax, :shipping, :total, :currency,
             :submission, :validity, :delivery_days, :terms, :warranty, :file_name,
             :evidence, 'Verified', CAST(:payload AS jsonb))"""
        ),
        {
            "id": record_id,
            "quote_id": quote_id,
            "reference": reference,
            "request_id": request_id,
            "vendor_id": vendor_id,
            "vendor_name": vendor_name,
            "item_name": item_name,
            "quantity": terms.quantity,
            "unit_price": terms.unitPrice,
            "tax": terms.tax,
            "shipping": terms.shipping,
            "total": total,
            "currency": terms.currency,
            "submission": date.today(),
            "validity": terms.validUntil,
            "delivery_days": terms.deliveryDays,
            "terms": terms.paymentTerms,
            "warranty": terms.warrantyMonths,
            "file_name": terms.source,
            "evidence": terms.source,
            "payload": json.dumps(payload, default=str),
        },
    )

    if reusable:
        connection.execute(
            text(
                """INSERT INTO public.supplier_offers (vendor_id, item_key, reference, terms, verified)
                VALUES (:vendor_id, :item_key, :reference, CAST(:terms AS jsonb), true)
                ON CONFLICT (vendor_id, item_key, reference) DO UPDATE
                SET terms = EXCLUDED.terms, verified = true, updated_at = now()"""
            ),
            {
                "vendor_id": vendor_id,
                "item_key": item_name.strip().lower(),
                "reference": reference,
                "terms": terms.model_dump_json(),
            },
        )


def resume_saved_workflow(
    connection,
    request_id: str,
    payload: ResumeInput,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
    """Save inline inventory/offer confirmation and immediately resume evaluation."""
    with logfire.span(
        "procurement.resume_workflow",
        correlation_id=current_correlation_id() or "",
        has_stock=payload.available_stock is not None,
        has_terms=payload.terms is not None,
        reusable=payload.reusable,
    ) as span:
        result = _resume_saved_workflow_impl(connection, request_id, payload, on_event=on_event)
        span.set_attribute("workflow_status", result.workflow_status)
        return result


def _resume_saved_workflow_impl(
    connection,
    request_id: str,
    payload: ResumeInput,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
    request_row = connection.execute(
        text("SELECT payload FROM public.purchase_requests WHERE request_id=:id"),
        {"id": request_id},
    ).mappings().first()
    if request_row is None:
        raise HTTPException(status_code=404, detail="Purchase request not found in the database")
    request_data = dict(request_row["payload"])

    if payload.available_stock is not None:
        _upsert_inventory_stock(
            connection,
            request_data,
            payload.available_stock,
            payload.workflow_id or request_id,
        )

    if payload.terms is not None:
        if not payload.confirmed:
            raise HTTPException(
                status_code=422, detail="Confirm that these terms match supplier evidence before saving."
            )
        key = (payload.candidate_key or "").strip()
        if key and _is_uuid(key):
            offer = connection.execute(
                text(
                    """SELECT o.id::text AS id, o.vendor_id, o.reference, v.company_name
                    FROM public.supplier_offers o
                    JOIN public.vendors v USING (vendor_id)
                    WHERE o.id::text = :id"""
                ),
                {"id": key},
            ).mappings().first()
            if offer is None:
                raise HTTPException(status_code=404, detail="Catalogue offer not found")
            if payload.reusable:
                connection.execute(
                    text(
                        """UPDATE public.supplier_offers
                        SET terms = CAST(:terms AS jsonb), verified = true, updated_at = now()
                        WHERE id::text = :id"""
                    ),
                    {"id": key, "terms": payload.terms.model_dump_json()},
                )
            _save_verified_quote_for_request(
                connection,
                request_id=request_id,
                request_data=request_data,
                vendor_id=offer["vendor_id"],
                vendor_name=offer["company_name"],
                terms=payload.terms,
                reference=offer["reference"],
                reusable=payload.reusable,
            )
            connection.execute(
                text(
                    """UPDATE public.vendors
                    SET status = 'Active',
                        payload = jsonb_set(payload, '{status}', '"Active"'::jsonb),
                        updated_at = now()
                    WHERE vendor_id = :vendor_id AND status = 'Under Review'"""
                ),
                {"vendor_id": offer["vendor_id"]},
            )
        elif key.startswith("QT-"):
            quote = connection.execute(
                text("SELECT vendor_id, vendor_name, reference_number FROM public.supplier_quotes WHERE quote_id = :id"),
                {"id": key},
            ).mappings().first()
            if quote is None:
                raise HTTPException(status_code=404, detail="Quotation not found")
            connection.execute(
                text("UPDATE public.supplier_quotes SET status = 'Superseded', updated_at = now() WHERE quote_id = :id"),
                {"id": key},
            )
            _save_verified_quote_for_request(
                connection,
                request_id=request_id,
                request_data=request_data,
                vendor_id=quote["vendor_id"],
                vendor_name=quote["vendor_name"],
                terms=payload.terms,
                reference=quote["reference_number"],
                reusable=payload.reusable,
            )
        else:
            vendor_id = payload.vendor_id or key
            vendor = connection.execute(
                text("SELECT vendor_id, company_name FROM public.vendors WHERE vendor_id = :id"),
                {"id": vendor_id},
            ).mappings().first()
            if vendor is None:
                raise HTTPException(status_code=404, detail="Select a registered vendor for this offer")
            reference = f"OFFER-{uuid4().hex[:6].upper()}"
            _save_verified_quote_for_request(
                connection,
                request_id=request_id,
                request_data=request_data,
                vendor_id=vendor["vendor_id"],
                vendor_name=vendor["company_name"],
                terms=payload.terms,
                reference=reference,
                reusable=payload.reusable,
            )

    return evaluate_saved(connection, request_id, WorkflowApprovalInput(force=True), on_event=on_event)


def list_saved_workflows(request_id: str | None = None) -> list[dict]:
    query = "SELECT workflow_id, request_id, status, response_payload, created_at FROM public.procurement_workflows"
    # Return terminal decisions too: callers pick the latest run per request, so
    # filtering these rows can make an older pending recommendation reappear.
    params: dict[str, str] = {}
    if request_id:
        query += " WHERE request_id=:request_id"
        params["request_id"] = request_id
    query += " ORDER BY created_at DESC LIMIT 100"
    try:
        with get_engine().connect() as connection:
            rows = connection.execute(text(query), params).mappings().all()
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Could not load saved procurement workflows") from exc
    return [
        {
            "workflowId": row["workflow_id"],
            "requestId": row["request_id"],
            "status": row["status"],
            "response": row["response_payload"],
            "createdAt": row["created_at"].isoformat(),
        }
        for row in rows
    ]
