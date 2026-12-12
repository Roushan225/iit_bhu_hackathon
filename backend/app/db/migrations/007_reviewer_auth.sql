-- Reviewer identities, hashed session tokens, and single-use workflow approval audit log.
CREATE TABLE IF NOT EXISTS public.procurement_reviewers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reviewer_id VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(320) NOT NULL UNIQUE,
    full_name VARCHAR(200) NOT NULL,
    role VARCHAR(60) NOT NULL DEFAULT 'procurement_reviewer'
        CHECK (role IN ('procurement_reviewer', 'finance_approver', 'procurement_admin')),
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reviewer_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    reviewer_id VARCHAR(60) NOT NULL
        REFERENCES public.procurement_reviewers(reviewer_id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_reviewer_sessions_reviewer
    ON public.reviewer_sessions (reviewer_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS public.procurement_approvals (
    approval_id VARCHAR(60) PRIMARY KEY,
    workflow_id VARCHAR(60) NOT NULL UNIQUE
        REFERENCES public.procurement_workflows(workflow_id) ON DELETE CASCADE,
    request_id VARCHAR(50) NOT NULL
        REFERENCES public.purchase_requests(request_id) ON DELETE CASCADE,
    reviewer_id VARCHAR(60) NOT NULL
        REFERENCES public.procurement_reviewers(reviewer_id) ON DELETE RESTRICT,
    reviewer_email VARCHAR(320) NOT NULL,
    reviewer_role VARCHAR(60) NOT NULL,
    decision VARCHAR(20) NOT NULL CHECK (decision IN ('approved', 'rejected')),
    vendor_name VARCHAR(200) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
    currency CHAR(3) NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_procurement_approvals_request
    ON public.procurement_approvals (request_id, created_at DESC);

ALTER TABLE public.procurement_reviewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviewer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_approvals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.procurement_reviewers, public.reviewer_sessions,
    public.procurement_approvals FROM anon, authenticated, service_role;
