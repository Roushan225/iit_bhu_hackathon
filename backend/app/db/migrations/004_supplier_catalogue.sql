-- Confirmations apply to this item, quoted quantity, currency and delivery scope.
CREATE TABLE IF NOT EXISTS public.supplier_offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id varchar(40) NOT NULL REFERENCES public.vendors(vendor_id) ON DELETE CASCADE,
    item_key text NOT NULL,
    reference text NOT NULL,
    terms jsonb NOT NULL,
    verified boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (vendor_id, item_key, reference)
);
CREATE INDEX IF NOT EXISTS ix_offers_item ON public.supplier_offers(item_key);
ALTER TABLE public.supplier_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.supplier_offers FROM anon, authenticated, service_role;
-- Existing workflow rows are the audit history. A reviewed run can be decided once.
ALTER TABLE public.procurement_workflows ADD COLUMN IF NOT EXISTS reviewed_run varchar(60);
CREATE UNIQUE INDEX IF NOT EXISTS ix_workflow_reviewed_once
    ON public.procurement_workflows(reviewed_run) WHERE reviewed_run IS NOT NULL;
