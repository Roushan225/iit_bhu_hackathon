-- Procurement application records. The FastAPI backend connects directly to Postgres;
-- browser clients must use the backend API, never a database credential.
CREATE TABLE IF NOT EXISTS public.vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id VARCHAR(40) NOT NULL UNIQUE,
    company_name VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'Active',
    contact_person VARCHAR(200) NOT NULL,
    email VARCHAR(320) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    address TEXT NOT NULL,
    website TEXT NOT NULL DEFAULT '',
    gst_number VARCHAR(40) NOT NULL DEFAULT '',
    payment_terms VARCHAR(200) NOT NULL,
    delivery_time VARCHAR(120) NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    reliability_score NUMERIC(5,2),
    total_orders INTEGER NOT NULL DEFAULT 0 CHECK (total_orders >= 0),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.purchase_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(240) NOT NULL,
    item_name VARCHAR(500) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    estimated_unit_price NUMERIC(14,2) NOT NULL CHECK (estimated_unit_price >= 0),
    estimated_total_cost NUMERIC(14,2) NOT NULL CHECK (estimated_total_cost >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'USD',
    department VARCHAR(160) NOT NULL,
    requested_by VARCHAR(200) NOT NULL,
    justification TEXT NOT NULL,
    required_delivery_date DATE NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'Pending',
    status_notes TEXT NOT NULL DEFAULT '',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inventory_items (
    sku VARCHAR(80) PRIMARY KEY,
    product_name VARCHAR(500) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    unit_of_measurement VARCHAR(40) NOT NULL DEFAULT 'Units',
    available_quantity INTEGER NOT NULL CHECK (available_quantity >= 0),
    reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
    minimum_stock_level INTEGER NOT NULL DEFAULT 0 CHECK (minimum_stock_level >= 0),
    unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
    storage_location VARCHAR(240) NOT NULL,
    supplier_name VARCHAR(200) NOT NULL DEFAULT '',
    evidence_reference VARCHAR(500) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_inventory_reserved_not_over_available
        CHECK (reserved_quantity <= available_quantity)
);

CREATE TABLE IF NOT EXISTS public.supplier_quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_id VARCHAR(60) NOT NULL UNIQUE,
    reference_number VARCHAR(100) NOT NULL,
    request_id VARCHAR(50) NOT NULL REFERENCES public.purchase_requests(request_id) ON DELETE CASCADE,
    vendor_id VARCHAR(40) NOT NULL REFERENCES public.vendors(vendor_id) ON DELETE RESTRICT,
    vendor_name VARCHAR(200) NOT NULL,
    item_name VARCHAR(500) NOT NULL,
    quantity NUMERIC(12,3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
    tax_amount NUMERIC(14,2),
    shipping_amount NUMERIC(14,2),
    total_amount NUMERIC(14,2) NOT NULL CHECK (total_amount >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'USD',
    submission_date DATE NOT NULL,
    validity_date DATE NOT NULL,
    delivery_days INTEGER NOT NULL CHECK (delivery_days >= 0),
    payment_terms VARCHAR(500) NOT NULL,
    warranty_months INTEGER,
    file_name VARCHAR(255) NOT NULL,
    evidence_reference VARCHAR(500) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'Pending',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.procurement_workflows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id VARCHAR(60) NOT NULL UNIQUE,
    request_id VARCHAR(50) NOT NULL REFERENCES public.purchase_requests(request_id) ON DELETE CASCADE,
    status VARCHAR(60) NOT NULL,
    request_payload JSONB NOT NULL,
    response_payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_purchase_requests_status_created
    ON public.purchase_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_supplier_quotes_request
    ON public.supplier_quotes (request_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_inventory_product_name
    ON public.inventory_items (lower(product_name));
CREATE INDEX IF NOT EXISTS ix_workflows_request_updated
    ON public.procurement_workflows (request_id, updated_at DESC);

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_workflows ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.vendors, public.purchase_requests, public.inventory_items,
    public.supplier_quotes, public.procurement_workflows FROM anon, authenticated, service_role;
