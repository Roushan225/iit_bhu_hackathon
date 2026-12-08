from __future__ import annotations

import json
from datetime import date
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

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
from app.schemas.vendor_research import ResearchQuote


def build_request_from_database(
    request_id: str, decision: WorkflowApprovalInput
) -> tuple[ProcurementEvaluationRequest, dict]:
    """Load a request and its current vendor, inventory, and quote records for the agent."""
    try:
        with get_engine().connect() as connection:
            request_row = connection.execute(
                text("SELECT payload FROM public.purchase_requests WHERE request_id=:id"),
                {"id": request_id},
            ).mappings().first()
            if request_row is None:
                raise HTTPException(status_code=404, detail="Purchase request not found in the database")

            request_data = dict(request_row["payload"])
            inventory_row = connection.execute(
                text(
                    """SELECT payload FROM public.inventory_items
                    WHERE lower(product_name)=lower(:item_name) ORDER BY updated_at DESC LIMIT 1"""
                ),
                {"item_name": request_data["itemName"]},
            ).mappings().first()
            quote_rows = connection.execute(
                text(
                    """WITH ranked_quotes AS (
                        SELECT q.*, ROW_NUMBER() OVER (PARTITION BY q.vendor_id ORDER BY q.created_at DESC) AS quote_rank
                        FROM public.supplier_quotes q WHERE q.request_id=:request_id
                    )
                    SELECT q.payload AS quote_payload, q.currency, q.quantity, q.unit_price,
                    q.tax_amount, q.shipping_amount, q.total_amount, q.validity_date,
                    q.delivery_days, q.payment_terms, q.warranty_months, q.evidence_reference,
                    v.vendor_id, v.company_name, v.status AS vendor_status
                    FROM ranked_quotes q JOIN public.vendors v ON v.vendor_id=q.vendor_id
                    WHERE q.quote_rank=1 AND q.status NOT IN ('Flagged', 'Rejected', 'Superseded')
                    ORDER BY v.company_name"""
                ),
                {"request_id": request_id},
            ).mappings().all()
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Could not load procurement data from Postgres") from exc

    details = PurchaseRequestDetails(
        item_description=request_data["itemName"],
        quantity=request_data["quantity"],
        budget_amount=request_data.get("estimatedTotalCost"),
        currency=request_data.get("currency", "USD"),
        specifications=[],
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

    quotes: list[ResearchQuote] = []
    vendor_records: list[ComplianceVendor] = []
    for row in quote_rows:
        quote_data = dict(row["quote_payload"])
        if row["tax_amount"] is None or row["shipping_amount"] is None:
            raise HTTPException(
                status_code=422,
                detail=f"Enter tax and shipping for {row['company_name']} (use 0 when there is no charge) before evaluation",
            )
        vendor_name = row["company_name"]
        evidence = row["evidence_reference"]
        quotes.append(
            ResearchQuote(
                vendor_name=vendor_name,
                currency=quote_data.get("currency", request_data.get("currency", "USD")),
                line_items=[
                    {
                        "description": quote_data["productDetails"],
                        "quantity": row["quantity"],
                        "unit_price": row["unit_price"],
                        "stated_line_total": Decimal(row["quantity"]) * Decimal(row["unit_price"]),
                    }
                ],
                tax_amount=row["tax_amount"] or Decimal("0.00"),
                shipping_amount=row["shipping_amount"] or Decimal("0.00"),
                stated_total=row["total_amount"],
                payment_terms=row["payment_terms"],
                quote_valid_until=row["validity_date"],
                quote_evidence_reference=evidence,
                delivery_days=row["delivery_days"],
                delivery_evidence_reference=evidence,
                warranty_months=row["warranty_months"],
                warranty_evidence_reference=evidence if row["warranty_months"] is not None else None,
            )
        )
        status_value = str(row["vendor_status"]).casefold()
        compliance_status = "active" if status_value in {"active", "approved", "preferred"} else (
            "inactive" if status_value == "inactive" else "unknown"
        )
        vendor_records.append(
            ComplianceVendor(
                vendor_name=vendor_name,
                status=compliance_status,
                status_evidence_reference=f"vendor-record:{row['vendor_id']}",
                quote_valid_until=row["validity_date"],
                quote_evidence_reference=evidence,
                warranty_months=row["warranty_months"],
                warranty_evidence_reference=evidence if row["warranty_months"] is not None else None,
            )
        )

    estimated_total = Decimal(str(request_data["estimatedTotalCost"]))
    procurement_request = ProcurementEvaluationRequest(
        purchase_request_id=request_id,
        request_details=details,
        assessment_date=date.today(),
        purchase_amount=estimated_total,
        currency=request_data.get("currency", "USD"),
        budget=BudgetSnapshot(
            currency=request_data.get("currency", "USD"),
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
        maximum_delivery_days=None,
        human_approval=decision.human_approval,
    )
    return procurement_request, request_data


def ensure_pending_approval(request_id: str) -> None:
    try:
        with get_engine().connect() as connection:
            status_value = connection.execute(
                text(
                    """SELECT status FROM public.procurement_workflows
                    WHERE request_id=:request_id ORDER BY created_at DESC LIMIT 1"""
                ),
                {"request_id": request_id},
            ).scalar_one_or_none()
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Could not check the saved approval state") from exc
    if status_value != "awaiting_human_approval":
        raise HTTPException(status_code=409, detail="This request has no pending agent recommendation to approve")


def persist_workflow(
    request: ProcurementEvaluationRequest,
    response: ProcurementEvaluationResponse,
) -> ProcurementEvaluationResponse:
    workflow_id = f"WF-{date.today().year}-{uuid4().hex[:8].upper()}"
    updated = response.model_copy(update={"workflow_run_id": workflow_id})
    try:
        with get_engine().begin() as connection:
            connection.execute(
                text(
                    """INSERT INTO public.procurement_workflows
                    (workflow_id, request_id, status, request_payload, response_payload)
                    VALUES (:workflow_id, :request_id, :status, CAST(:request_payload AS jsonb),
                     CAST(:response_payload AS jsonb))"""
                ),
                {
                    "workflow_id": workflow_id,
                    "request_id": request.purchase_request_id,
                    "status": updated.workflow_status,
                    "request_payload": json.dumps(request.model_dump(mode="json"), default=str),
                    "response_payload": json.dumps(updated.model_dump(mode="json"), default=str),
                },
            )
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="The agent ran but its result could not be saved") from exc
    return updated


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
