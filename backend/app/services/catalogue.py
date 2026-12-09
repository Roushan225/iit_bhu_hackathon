"""CSV onboarding into a supplier directory and a separate, unverified offer catalogue."""
import csv
import io

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import text

from app.api.routes.application_data import insert_vendor
from app.schemas.application import VendorInput
from app.schemas.sourcing import ImportInput, OfferTerms


# Defaults also accept the team's original synthetic scenario CSV.
COLUMNS = {
    "companyName": "companyName", "itemName": "itemName", "reference": "referenceNumber",
    "contactPerson": "contactPerson", "email": "email", "phone": "phone", "address": "address",
    "category": "category", "unitPrice": "unitPrice", "quantity": "quoteQuantity", "stock": "stock",
    "tax": "tax", "shipping": "deliveryCharges", "currency": "currency", "deliveryDays": "deliveryDays",
    "validUntil": "validityDate", "paymentTerms": "paymentTerms", "source": "fileName",
    "location": "deliveryLocation", "specifications": "productDetails", "warrantyMonths": "warrantyMonths",
}
REQUIRED_TERMS = ("quantity", "unitPrice", "stock", "tax", "shipping", "currency", "deliveryDays",
                  "paymentTerms", "validUntil", "source")
CONTACT = ("contactPerson", "email", "phone", "address", "category")


def import_catalogue(connection, upload: ImportInput):
    reader = csv.DictReader(io.StringIO(upload.csv_text.lstrip("\ufeff")), strict=True)
    headers = reader.fieldnames or []
    if not headers or len(set(headers)) != len(headers):
        raise HTTPException(422, "Provide a CSV with unique column headers.")
    mapping = {key: upload.mapping.get(key, default if default in headers else key)
               for key, default in COLUMNS.items()}
    if upload.mode == "import":
        connection.execute(text("SELECT pg_advisory_xact_lock(87235431)"))
    rows, seen = [], set()
    imported = 0
    for number, raw in enumerate(reader, start=2):
        if number > 502:
            raise HTTPException(422, "Import up to 500 rows per file.")
        fields = {key: (raw.get(header) or "").strip() for key, header in mapping.items()}
        name, item, ref = (fields[key] for key in ("companyName", "itemName", "reference"))
        errors = [f"Missing {key}" for key in ("companyName", "itemName", "reference") if not fields[key]]
        if len(name) > 200 or len(item) > 500 or len(ref) > 100:
            errors.append("Supplier, item or reference exceeds the allowed length.")
        if None in raw:
            errors.append("Too many CSV values. Check quoting and column mapping.")
        present = {key: fields[key] for key in OfferTerms.model_fields if fields.get(key)}
        try:
            terms = OfferTerms.model_validate(present)
        except ValidationError as exc:
            errors.extend(f"{e['loc'][0]}: {e['msg']}" for e in exc.errors())
        missing = [key for key in (*CONTACT, *REQUIRED_TERMS) if not fields[key]]
        key = (name.casefold(), item.lower(), ref)
        vendors = connection.execute(text(
            "SELECT vendor_id FROM public.vendors WHERE lower(company_name)=lower(:name) ORDER BY vendor_id"
        ), {"name": name}).scalars().all()
        if len(vendors) > 1:
            errors.append("Ambiguous supplier name. Resolve duplicate directory entries first.")
        vendor_id = vendors[0] if vendors else None
        duplicate = key in seen or bool(vendor_id and connection.execute(text(
            "SELECT 1 FROM public.supplier_offers WHERE vendor_id=:v AND item_key=:i AND reference=:r"
        ), {"v": vendor_id, "i": item.lower(), "r": ref}).scalar())
        seen.add(key)
        # Identity is required. Missing contact data is retained as empty, never invented.
        csv_status = (raw.get("status") or "").strip()
        resolved_status = (
            csv_status
            if csv_status in {"Active", "Inactive", "Under Review"} and not any(not fields[k] for k in CONTACT)
            else "Under Review"
        )
        profile = dict(companyName=name, **{k: fields[k] for k in CONTACT},
                       paymentTerms=fields["paymentTerms"], deliveryTime=fields["deliveryDays"],
                       status=resolved_status)
        if not vendor_id:
            for field, info in VendorInput.model_fields.items():
                if not profile.get(field):
                    continue
                try:
                    from pydantic import TypeAdapter
                    from typing import Annotated
                    TypeAdapter(Annotated[info.annotation, *info.metadata]).validate_python(profile[field])
                except ValidationError:
                    errors.append(f"Invalid {field}")
        state = "invalid" if errors else "duplicate" if duplicate else "pending"
        rows.append(dict(line=number, vendor=name, item=item, status=state, missing=missing, errors=errors))
        if upload.mode == "preview" or state != "pending":
            continue
        if not vendor_id:
            # Existing NOT NULL directory columns accept blanks in a pending draft.
            vendor_id = insert_vendor(connection, VendorInput.model_construct(**profile))["vendorId"]
        connection.execute(text("""
            INSERT INTO public.supplier_offers(vendor_id,item_key,reference,terms)
            VALUES (:v,:i,:r,CAST(:terms AS jsonb))
        """), {"v": vendor_id, "i": item.lower(), "r": ref, "terms": terms.model_dump_json()})
        imported += 1
    if upload.mode == "import" and any(row["errors"] for row in rows):
        raise HTTPException(422, "Fix invalid rows shown in preview. The import was rolled back.")
    return {"headers": headers, "mapping": mapping, "rows": rows, "imported": imported}


def catalogue_rows(connection):
    return connection.execute(text("""
        SELECT o.id::text AS id, o.item_key AS item, o.reference, o.terms, o.verified,
               v.vendor_id, v.company_name AS vendor, v.status AS vendor_status
        FROM public.supplier_offers o JOIN public.vendors v USING(vendor_id)
        ORDER BY v.company_name, o.item_key, o.reference
    """)).mappings().all()
