-- Performance indexes for multi-vendor Indian catalogue search and INR defaults.
CREATE INDEX IF NOT EXISTS ix_vendors_category_lower
    ON public.vendors (lower(category));

CREATE INDEX IF NOT EXISTS ix_vendors_status_lower
    ON public.vendors (lower(status));

CREATE INDEX IF NOT EXISTS ix_offers_verified_item
    ON public.supplier_offers (item_key)
    WHERE verified = true;

CREATE INDEX IF NOT EXISTS ix_offers_vendor_id
    ON public.supplier_offers (vendor_id);

ALTER TABLE public.purchase_requests
    ALTER COLUMN currency SET DEFAULT 'INR';

ALTER TABLE public.supplier_quotes
    ALTER COLUMN currency SET DEFAULT 'INR';
