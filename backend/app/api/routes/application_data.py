from __future__ import annotations

import hashlib
import json
import logging
from datetime import date
from decimal import Decimal
from uuid import UUID, uuid4

from fastapi import APIRouter, Header, HTTPException, Query, Response, status
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.core.tracing import current_correlation_id, safe_error_category
from app.db.session import get_engine
from app.schemas.application import (
    InventoryDeleteResponse,
    InventoryItemInput,
    PurchaseRequestInput,
    PurchaseRequestStatusUpdate,
    QuoteInput,
    QuoteStatusUpdate,
    VendorInput,
)
from app.schemas.sourcing import ImportInput, OfferTerms

logger = logging.getLogger(__name__)
router = APIRouter(tags=["procurement-data"])


def _json(value: dict) -> str:
    return json.dumps(value, default=str)


def _run_error(action: str, exc: Exception) -> HTTPException:
    logger.error(
        "Database operation failed; correlation_id=%s error_category=%s",
        current_correlation_id() or "",
        safe_error_category(exc),
    )
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=f"Could not {action}. Check the backend database connection.",
    )


def _vendor_record(row) -> dict:
    return dict(row["payload"])


def _request_record(row) -> dict:
    return dict(row["payload"])


def _inventory_record(row) -> dict:
    return dict(row["payload"])


def _quote_record(row) -> dict:
    return dict(row["payload"])


def _fetch_payloads(query: str, params: dict | None = None) -> list[dict]:
    try:
        with get_engine().connect() as connection:
            rows = connection.execute(text(query), params or {}).mappings().all()
        return [dict(row["payload"]) for row in rows]
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("load procurement records", exc) from exc


@router.get("/api/vendors")
def list_vendors(
    search: str | None = None,
    category: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
) -> dict:
    conditions = ["TRUE"]
    params: dict[str, str] = {}
    if search and search.strip():
        conditions.append("(company_name ILIKE :search OR vendor_id ILIKE :search OR email ILIKE :search)")
        params["search"] = f"%{search.strip()}%"
    if category and category != "All":
        conditions.append("category = :category")
        params["category"] = category
    if status_filter and status_filter != "All":
        conditions.append("status = :vendor_status")
        params["vendor_status"] = status_filter
    payloads = _fetch_payloads(
        "SELECT payload FROM public.vendors WHERE " + " AND ".join(conditions) + " ORDER BY created_at DESC",
        params,
    )
    return {"data": payloads}


@router.get("/api/vendors/catalogue")
def list_supplier_catalogue() -> list[dict]:
    from app.services.catalogue import catalogue_rows

    try:
        with get_engine().connect() as connection:
            rows = catalogue_rows(connection)
        return [dict(row) for row in rows]
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("load supplier catalogue", exc) from exc


@router.post("/api/vendors/catalogue/import")
def import_supplier_catalogue(upload: ImportInput) -> dict:
    from app.services.catalogue import import_catalogue

    try:
        with get_engine().begin() as connection:
            return import_catalogue(connection, upload)
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("import supplier catalogue", exc) from exc


@router.patch("/api/vendors/catalogue/{offer_id}")
def confirm_supplier_offer(offer_id: str, terms: OfferTerms) -> dict:
    try:
        with get_engine().begin() as connection:
            row = connection.execute(
                text(
                    """UPDATE public.supplier_offers
                    SET terms = CAST(:terms AS jsonb), verified = true, updated_at = now()
                    WHERE id::text = :offer_id
                    RETURNING id::text AS id, vendor_id, item_key AS item, reference, terms, verified"""
                ),
                {"offer_id": offer_id, "terms": terms.model_dump_json()},
            ).mappings().first()
            if row is None:
                raise HTTPException(status_code=404, detail="Catalogue offer not found")
            connection.execute(
                text(
                    """UPDATE public.vendors
                    SET status = 'Active',
                        payload = jsonb_set(payload, '{status}', '"Active"'::jsonb),
                        updated_at = now()
                    WHERE vendor_id = :vendor_id AND status = 'Under Review'"""
                ),
                {"vendor_id": row["vendor_id"]},
            )
        return dict(row)
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("confirm supplier offer", exc) from exc


@router.get("/api/vendors/{identifier}")
def get_vendor(identifier: str) -> dict:
    rows = _fetch_payloads(
        "SELECT payload FROM public.vendors WHERE vendor_id = :identifier OR id::text = :identifier LIMIT 1",
        {"identifier": identifier},
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return {"data": rows[0]}


def insert_vendor(connection, request: VendorInput) -> dict:
    vendor_id = f"VND-{uuid4().hex[:8].upper()}"
    record_id = str(uuid4())
    website = getattr(request, "website", "") or ""
    gst_number = getattr(request, "gstNumber", "") or ""
    notes = getattr(request, "notes", "") or ""
    reliability_score = getattr(request, "reliabilityScore", None)
    total_orders = getattr(request, "totalOrders", 0) or 0
    payload = {
        "companyName": request.companyName,
        "contactPerson": request.contactPerson,
        "email": request.email,
        "phone": request.phone,
        "address": request.address,
        "category": request.category,
        "website": website,
        "gstNumber": gst_number,
        "paymentTerms": request.paymentTerms,
        "deliveryTime": request.deliveryTime,
        "status": request.status,
        "notes": notes,
        "reliabilityScore": float(reliability_score) if reliability_score is not None else None,
        "totalOrders": total_orders,
        "_id": record_id,
        "id": vendor_id,
        "vendorId": vendor_id,
        "successfulDeliveries": 0,
    }
    connection.execute(
        text(
            """INSERT INTO public.vendors
            (id, vendor_id, company_name, category, status, contact_person, email, phone,
             address, website, gst_number, payment_terms, delivery_time, notes,
             reliability_score, total_orders, payload)
            VALUES (:id, :vendor_id, :company_name, :category, :status, :contact_person,
             :email, :phone, :address, :website, :gst_number, :payment_terms,
             :delivery_time, :notes, :reliability_score, :total_orders, CAST(:payload AS jsonb))"""
        ),
        {
            "id": record_id,
            "vendor_id": vendor_id,
            "company_name": request.companyName,
            "category": request.category,
            "status": request.status,
            "contact_person": request.contactPerson,
            "email": request.email,
            "phone": request.phone,
            "address": request.address,
            "website": website,
            "gst_number": gst_number,
            "payment_terms": request.paymentTerms,
            "delivery_time": request.deliveryTime,
            "notes": notes,
            "reliability_score": reliability_score,
            "total_orders": total_orders,
            "payload": _json(payload),
        },
    )
    return payload


@router.post("/api/vendors", status_code=status.HTTP_201_CREATED)
def create_vendor(request: VendorInput) -> dict:
    try:
        with get_engine().begin() as connection:
            payload = insert_vendor(connection, request)
    except IntegrityError as exc:
        raise HTTPException(status_code=409, detail="A vendor with these details already exists") from exc
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("save vendor", exc) from exc
    return {"data": payload}


@router.put("/api/vendors/{identifier}")
def update_vendor(identifier: str, request: VendorInput) -> dict:
    try:
        with get_engine().begin() as connection:
            row = connection.execute(
                text("SELECT id::text, vendor_id, payload FROM public.vendors WHERE vendor_id=:key OR id::text=:key LIMIT 1"),
                {"key": identifier},
            ).mappings().first()
            if row is None:
                raise HTTPException(status_code=404, detail="Vendor not found")
            payload = dict(row["payload"])
            payload.update(request.model_dump(mode="json"))
            connection.execute(
                text(
                    """UPDATE public.vendors SET company_name=:company_name, category=:category,
                    status=:status, contact_person=:contact_person, email=:email, phone=:phone,
                    address=:address, website=:website, gst_number=:gst_number,
                    payment_terms=:payment_terms, delivery_time=:delivery_time, notes=:notes,
                    reliability_score=:reliability_score, total_orders=:total_orders,
                    payload=CAST(:payload AS jsonb), updated_at=now() WHERE id=:id"""
                ),
                {
                    "id": row["id"], "company_name": request.companyName, "category": request.category,
                    "status": request.status, "contact_person": request.contactPerson,
                    "email": request.email, "phone": request.phone, "address": request.address,
                    "website": request.website, "gst_number": request.gstNumber,
                    "payment_terms": request.paymentTerms, "delivery_time": request.deliveryTime,
                    "notes": request.notes, "reliability_score": request.reliabilityScore,
                    "total_orders": request.totalOrders, "payload": _json(payload),
                },
            )
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("update vendor", exc) from exc
    return {"data": payload}


@router.patch("/api/vendors/{identifier}/status")
def update_vendor_status(identifier: str, request: dict) -> dict:
    next_status = str(request.get("status", "")).strip()
    if not next_status:
        raise HTTPException(status_code=422, detail="status is required")
    try:
        with get_engine().begin() as connection:
            row = connection.execute(
                text("SELECT id::text, payload FROM public.vendors WHERE vendor_id=:key OR id::text=:key LIMIT 1"),
                {"key": identifier},
            ).mappings().first()
            if row is None:
                raise HTTPException(status_code=404, detail="Vendor not found")
            payload = dict(row["payload"])
            payload["status"] = next_status
            connection.execute(
                text("UPDATE public.vendors SET status=:status, payload=CAST(:payload AS jsonb), updated_at=now() WHERE id=:id"),
                {"id": row["id"], "status": next_status, "payload": _json(payload)},
            )
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("update vendor status", exc) from exc
    return {"data": payload}


@router.get("/api/vendors/{identifier}/performance")
def get_vendor_performance(identifier: str) -> dict:
    rows = _fetch_payloads(
        "SELECT payload FROM public.vendors WHERE vendor_id=:identifier OR id::text=:identifier LIMIT 1",
        {"identifier": identifier},
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Vendor not found")
    vendor = rows[0]
    total_orders = int(vendor.get("totalOrders") or 0)
    reliability = vendor.get("reliabilityScore")
    successful = int(vendor.get("successfulDeliveries") or 0)
    if total_orders > 0 and reliability is not None:
        if successful == 0:
            successful = round(float(reliability) * total_orders / 100.0)
        rate = round((successful / total_orders) * 100, 1)
        return {
            "data": {
                "evaluated": True,
                "historicalMetrics": {
                    "reliabilityScore": float(reliability),
                    "totalOrders": total_orders,
                    "successfulDeliveries": successful,
                    "deliverySuccessRate": rate,
                    "averageDeliveryDays": vendor.get("averageDeliveryDays"),
                },
            }
        }
    return {
        "data": {
            "evaluated": False,
            "historicalMetrics": {
                "reliabilityScore": None,
                "totalOrders": 0,
                "successfulDeliveries": 0,
                "deliverySuccessRate": None,
                "averageDeliveryDays": None,
            },
        }
    }


@router.delete("/api/vendors/{identifier}")
def delete_vendor(identifier: str) -> dict:
    try:
        with get_engine().begin() as connection:
            result = connection.execute(
                text("DELETE FROM public.vendors WHERE vendor_id=:key OR id::text=:key"),
                {"key": identifier},
            )
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Vendor not found")
    except IntegrityError as exc:
        raise HTTPException(status_code=409, detail="Vendor has quotations and cannot be deleted") from exc
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("delete vendor", exc) from exc
    return {"message": "Vendor deleted"}


@router.get("/api/requests")
def list_requests(status_filter: str | None = Query(default=None, alias="status"), search: str | None = None) -> dict:
    conditions = ["TRUE"]
    params: dict[str, str] = {}
    if status_filter and status_filter != "All":
        conditions.append("status = :request_status")
        params["request_status"] = status_filter
    if search and search.strip():
        conditions.append("(request_id ILIKE :search OR title ILIKE :search OR item_name ILIKE :search)")
        params["search"] = f"%{search.strip()}%"
    payloads = _fetch_payloads(
        "SELECT payload FROM public.purchase_requests WHERE " + " AND ".join(conditions) + " ORDER BY created_at DESC",
        params,
    )
    return {"data": payloads}


@router.get("/api/requests/{request_id}")
def get_request(request_id: str) -> dict:
    rows = _fetch_payloads(
        "SELECT payload FROM public.purchase_requests WHERE request_id=:id OR id::text=:id LIMIT 1",
        {"id": request_id},
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    return {"data": rows[0]}


@router.post("/api/requests", status_code=status.HTTP_201_CREATED)
def create_request(
    request: PurchaseRequestInput,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> dict:
    """Create a request; UUID keys make retries idempotent while preserving legacy callers."""
    parsed_idempotency_key = None
    if idempotency_key is not None:
        try:
            parsed_idempotency_key = str(UUID(idempotency_key))
        except ValueError:
            raise HTTPException(status_code=422, detail="Idempotency-Key must be a UUID") from None

    request_id = f"PR-{date.today().year}-{uuid4().hex[:6].upper()}"
    record_id = str(uuid4())
    estimated_total = (request.estimatedUnitPrice * request.quantity).quantize(Decimal("0.01"))
    payload = request.model_dump(mode="json")
    payload.update({
        "_id": record_id, "id": request_id, "requestId": request_id,
        "estimatedTotalCost": float(estimated_total), "status": "Pending",
        "statusNotes": "", "currency": request.currency,
    })
    request_fingerprint = hashlib.sha256(
        json.dumps(request.model_dump(mode="json"), sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    try:
        with get_engine().begin() as connection:
            inserted = connection.execute(
                text(
                    """INSERT INTO public.purchase_requests
                    (id, request_id, title, item_name, category, description, quantity,
                     estimated_unit_price, estimated_total_cost, currency, department,
                     requested_by, justification, required_delivery_date, payload,
                     idempotency_key, request_fingerprint)
                    VALUES (:id, :request_id, :title, :item_name, :category, :description,
                     :quantity, :unit_price, :total, :currency, :department, :requested_by,
                     :justification, :delivery_date, CAST(:payload AS jsonb),
                     CAST(:idempotency_key AS uuid), :request_fingerprint)
                    ON CONFLICT (idempotency_key) DO NOTHING
                    RETURNING payload"""
                ),
                {
                    "id": record_id, "request_id": request_id, "title": request.title,
                    "item_name": request.itemName, "category": request.category,
                    "description": request.description, "quantity": request.quantity,
                    "unit_price": request.estimatedUnitPrice, "total": estimated_total,
                    "currency": request.currency, "department": request.department,
                    "requested_by": request.requestedBy, "justification": request.justification,
                    "delivery_date": request.requiredDeliveryDate, "payload": _json(payload),
                    "idempotency_key": parsed_idempotency_key,
                    "request_fingerprint": request_fingerprint if parsed_idempotency_key else None,
                },
            ).mappings().first()
            if inserted is None and parsed_idempotency_key:
                existing = connection.execute(
                    text(
                        """SELECT payload, request_fingerprint
                        FROM public.purchase_requests WHERE idempotency_key=:idempotency_key"""
                    ),
                    {"idempotency_key": parsed_idempotency_key},
                ).mappings().first()
                if existing is None:
                    raise RuntimeError("Idempotent request record disappeared during replay")
                if existing["request_fingerprint"] != request_fingerprint:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Idempotency-Key was already used for a different purchase request",
                    )
                response.status_code = status.HTTP_200_OK
                return {"data": dict(existing["payload"])}
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("save purchase request", exc) from exc
    return {"data": payload}


@router.patch("/api/requests/{request_id}/status")
def update_request_status(request_id: str, request: PurchaseRequestStatusUpdate) -> dict:
    try:
        with get_engine().begin() as connection:
            row = connection.execute(
                text("SELECT id::text, payload FROM public.purchase_requests WHERE request_id=:id OR id::text=:id"),
                {"id": request_id},
            ).mappings().first()
            if row is None:
                raise HTTPException(status_code=404, detail="Purchase request not found")
            payload = dict(row["payload"])
            payload.update({"status": request.status, "statusNotes": request.statusNotes})
            connection.execute(
                text("UPDATE public.purchase_requests SET status=:status, status_notes=:notes, payload=CAST(:payload AS jsonb), updated_at=now() WHERE id=:id"),
                {"id": row["id"], "status": request.status, "notes": request.statusNotes, "payload": _json(payload)},
            )
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("update purchase request", exc) from exc
    return {"data": payload}


@router.get("/api/inventory")
def list_inventory() -> dict:
    return {"data": _fetch_payloads("SELECT payload FROM public.inventory_items ORDER BY product_name")}


@router.put("/api/inventory/{sku}")
def save_inventory(sku: str, request: InventoryItemInput) -> dict:
    if sku.casefold() != request.sku.casefold():
        raise HTTPException(status_code=422, detail="SKU in the path must match the request body")
    if request.reservedQuantity > request.availableQuantity:
        raise HTTPException(status_code=422, detail="Reserved quantity cannot exceed available quantity")
    record_id = f"INV-{request.sku}"
    payload = request.model_dump(mode="json")
    payload.update({
        "id": record_id,
        "evidenceReference": f"inventory:{request.sku}",
        "lastUpdated": date.today().isoformat(),
    })
    try:
        with get_engine().begin() as connection:
            connection.execute(
                text(
                    """INSERT INTO public.inventory_items
                    (sku, product_name, category, description, unit_of_measurement,
                     available_quantity, reserved_quantity, minimum_stock_level, unit_price,
                     storage_location, supplier_name, evidence_reference, payload)
                    VALUES (:sku, :name, :category, :description, :uom, :available,
                     :reserved, :minimum, :price, :location, :supplier, :evidence, CAST(:payload AS jsonb))
                    ON CONFLICT (sku) DO UPDATE SET product_name=EXCLUDED.product_name,
                     category=EXCLUDED.category, description=EXCLUDED.description,
                     unit_of_measurement=EXCLUDED.unit_of_measurement,
                     available_quantity=EXCLUDED.available_quantity,
                     reserved_quantity=EXCLUDED.reserved_quantity,
                     minimum_stock_level=EXCLUDED.minimum_stock_level,
                     unit_price=EXCLUDED.unit_price, storage_location=EXCLUDED.storage_location,
                     supplier_name=EXCLUDED.supplier_name, evidence_reference=EXCLUDED.evidence_reference,
                     payload=EXCLUDED.payload, updated_at=now()"""
                ),
                {
                    "sku": request.sku, "name": request.productName, "category": request.category,
                    "description": request.description, "uom": request.unitOfMeasurement,
                    "available": request.availableQuantity, "reserved": request.reservedQuantity,
                    "minimum": request.minimumStockLevel, "price": request.unitPrice,
                    "location": request.storageLocation, "supplier": request.supplierName,
                    "evidence": payload["evidenceReference"], "payload": _json(payload),
                },
            )
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("save inventory item", exc) from exc
    return {"data": payload}


@router.delete("/api/inventory/{sku}", response_model=InventoryDeleteResponse)
def delete_inventory(sku: str) -> InventoryDeleteResponse:
    try:
        with get_engine().begin() as connection:
            result = connection.execute(text("DELETE FROM public.inventory_items WHERE sku=:sku"), {"sku": sku})
        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Inventory item not found")
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("delete inventory item", exc) from exc
    return InventoryDeleteResponse(message="Inventory item deleted")


@router.get("/api/quotes")
def list_quotes(request_id: str | None = None) -> dict:
    if request_id:
        payloads = _fetch_payloads(
            "SELECT payload FROM public.supplier_quotes WHERE request_id=:request_id ORDER BY created_at DESC",
            {"request_id": request_id},
        )
    else:
        payloads = _fetch_payloads("SELECT payload FROM public.supplier_quotes ORDER BY created_at DESC")
    return {"data": payloads}


@router.post("/api/quotes", status_code=status.HTTP_201_CREATED)
def create_quote(request: QuoteInput) -> dict:
    quote_id = f"QT-{uuid4().hex[:10].upper()}"
    record_id = str(uuid4())
    payload = request.model_dump(mode="json")
    payload.update({"id": quote_id, "quoteId": quote_id, "evidenceReference": f"{request.referenceNumber}:{request.fileName}"})
    try:
        with get_engine().begin() as connection:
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
                     :evidence, :status, CAST(:payload AS jsonb))"""
                ),
                {
                    "id": record_id, "quote_id": quote_id, "reference": request.referenceNumber,
                    "request_id": request.requestId, "vendor_id": request.vendorId,
                    "vendor_name": request.vendorName, "item_name": request.productDetails,
                    "quantity": request.quantity, "unit_price": request.unitPrice,
                    "tax": request.tax, "shipping": request.deliveryCharges,
                    "total": request.totalAmount, "currency": request.currency,
                    "submission": request.submissionDate, "validity": request.validityDate,
                    "delivery_days": request.deliveryDays, "terms": request.paymentTerms,
                    "warranty": request.warrantyMonths, "file_name": request.fileName,
                    "evidence": payload["evidenceReference"], "status": request.status,
                    "payload": _json(payload),
                },
            )
    except IntegrityError as exc:
        raise HTTPException(
            status_code=422,
            detail="Quote must reference an existing purchase request and vendor in the database",
        ) from exc
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("save quotation", exc) from exc
    return {"data": payload}


@router.patch("/api/quotes/{quote_id}/status")
def update_quote_status(quote_id: str, request: QuoteStatusUpdate) -> dict:
    try:
        with get_engine().begin() as connection:
            row = connection.execute(
                text("SELECT id::text, payload FROM public.supplier_quotes WHERE quote_id=:id"),
                {"id": quote_id},
            ).mappings().first()
            if row is None:
                raise HTTPException(status_code=404, detail="Quotation not found")
            payload = dict(row["payload"])
            payload["status"] = request.status
            connection.execute(
                text("UPDATE public.supplier_quotes SET status=:status, payload=CAST(:payload AS jsonb), updated_at=now() WHERE id=:id"),
                {"id": row["id"], "status": request.status, "payload": _json(payload)},
            )
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise _run_error("update quotation status", exc) from exc
    return {"data": payload}
