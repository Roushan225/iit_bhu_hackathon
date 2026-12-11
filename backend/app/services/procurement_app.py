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
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.agents.procurement import run_procurement_coordinator
from app.core.config import get_settings
from app.db.session import get_engine
from app.schemas.application import WorkflowApprovalInput
from app.schemas.compliance import ComplianceRequirements, ComplianceVendor
from app.schemas.finance import BudgetSnapshot
from app.schemas.procurement import (
    InventorySnapshot,
    ProcurementEvaluationRequest,
    ProcurementEvaluationResponse,
    PurchaseRequestDetails,
)
from app.schemas.sourcing import Candidate, OfferTerms, ResumeInput
from app.schemas.vendor_research import ResearchQuote
from app.services.sourcing import discover, quote_values


def _map_compliance_status(vendor_status: str) -> str:
    value = str(vendor_status).casefold()
    if value in {"active", "approved", "preferred"}:
        return "active"
    if value == "inactive":
        return "inactive"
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

    accepted, pending, statuses, totals, vendor_perf, total_matched = discover(
        connection, request_data, quantity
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
        human_approval=decision.human_approval,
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
    """Evaluate a saved request (or apply a single-use human approval) and persist the run."""
    with logfire.span(
        "procurement.evaluate_saved",
        request_id=request_id,
        human_approval=decision.human_approval or "",
        force=decision.force,
    ) as span:
        result = _evaluate_saved_impl(connection, request_id, decision, on_event=on_event)
        span.set_attribute("workflow_status", result.workflow_status)
        span.set_attribute("recommended_vendor", result.recommended_vendor or "")
        return result


def _evaluate_saved_impl(
    connection,
    request_id: str,
    decision: WorkflowApprovalInput,
    on_event: Callable[[dict[str, Any]], None] | None = None,
) -> ProcurementEvaluationResponse:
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

    reviewed_run: str | None = None
    if decision.human_approval:
        if latest is None:
            raise HTTPException(
                status_code=409, detail="This request has no pending agent recommendation to approve"
            )
        expected_outcome = (
            "mock_purchase_order_created"
            if decision.human_approval == "approved"
            else "approval_rejected"
        )
        if (
            latest["status"] == expected_outcome
            and decision.workflow_id
            and latest.get("reviewed_run") == decision.workflow_id
        ):
            return ProcurementEvaluationResponse.model_validate(latest["response_payload"])
        if latest["status"] != "awaiting_human_approval":
            raise HTTPException(
                status_code=409, detail="This request has no pending agent recommendation to approve"
            )
        if decision.workflow_id and latest["workflow_id"] != decision.workflow_id:
            raise HTTPException(
                status_code=409,
                detail="This recommendation has been superseded by a newer workflow run",
            )
        reviewed_run = latest["workflow_id"]
    elif not decision.force and latest is not None and latest["status"] in {
        "awaiting_human_approval",
        "mock_purchase_order_created",
        "approval_rejected",
        "internal_inventory_available",
    }:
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
    if decision.human_approval and agent_request.human_approval != decision.human_approval:
        agent_request = agent_request.model_copy(update={"human_approval": decision.human_approval})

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
    try:
        return _persist_run(connection, agent_request, enriched, reviewed_run=reviewed_run)
    except IntegrityError as exc:
        raise HTTPException(
            status_code=409, detail="This workflow recommendation has already been reviewed"
        ) from exc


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
        request_id=request_id,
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
