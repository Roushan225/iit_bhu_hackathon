-- Add optional idempotency metadata without changing existing request records.
ALTER TABLE public.purchase_requests
    ADD COLUMN IF NOT EXISTS idempotency_key UUID,
    ADD COLUMN IF NOT EXISTS request_fingerprint CHAR(64);

-- NULL keys retain compatibility with clients that do not yet send the header.
-- A unique index serializes concurrent inserts that reuse the same key.
CREATE UNIQUE INDEX IF NOT EXISTS ix_purchase_requests_idempotency_key
    ON public.purchase_requests (idempotency_key);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ck_purchase_requests_idempotency_metadata_pair'
          AND conrelid = 'public.purchase_requests'::regclass
    ) THEN
        ALTER TABLE public.purchase_requests
            ADD CONSTRAINT ck_purchase_requests_idempotency_metadata_pair
            CHECK ((idempotency_key IS NULL) = (request_fingerprint IS NULL));
    END IF;
END $$;
