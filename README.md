# ProcurePilot

ProcurePilot is a procurement workflow prototype for managing purchase requests, vendors, quotations, inventory, approvals, finance, and compliance. The repository contains a React + Vite frontend and a FastAPI backend with RAG and rule-based procurement agents.

## Current status

- The frontend is the main working application and uses local/demo data for most screens.
- The backend includes RAG upload, retrieval, grounded-answer, and health routes under `/api/rag`.
- The AI Workspace includes a document upload and knowledge-chat panel connected to those routes.
- RAG uses Gemini for embeddings and answer generation, and PostgreSQL with pgvector for storage and nearest-neighbor search.
- RAG routes require a shared demo access token. This is a lightweight demo gate, not per-user authentication.
- Finance, Compliance, Vendor Research, and Procurement Coordinator endpoints are implemented with structured inputs and demo data. The agents are not yet connected to authoritative procurement data sources.

## Requirements

- Node.js 18 or newer and npm
- `uv` for Python and dependency management
- Tesseract OCR for scanned PDFs (`brew install tesseract` on macOS)
- Docker Desktop only if using the optional local database instead of the shared cloud database

## Run the frontend

From the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). To create a production bundle, run `npm run build` from `frontend/`; the output is written to `frontend/dist/`.

## Run the backend

Open a second terminal at the repository root:

```bash
cd backend
cp .env.example .env
uv python install 3.12
uv venv --clear --python 3.12 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
uv run --active uvicorn app.main:app --reload --port 8000
```

PDF ingestion extracts embedded text first and uses PyMuPDF + Tesseract OCR on pages with little or no embedded text. The OCR fallback currently uses English (`eng`). On macOS, install Tesseract with `brew install tesseract`; on a deployment host, install Tesseract and its English language data in the backend runtime. The RAG health endpoint reports upload dependencies as unavailable if Tesseract is missing.

Set `DATABASE_URL`, `GEMINI_API_KEY`, and `RAG_API_TOKEN` in `backend/.env` before using RAG. Generate a demo token on macOS with:

```bash
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Enter that token in the AI Workspace's **Demo access key** field. It stays in the browser tab's session storage and is sent as a bearer token to the backend.

Check the backend with:

- Health endpoint: <http://localhost:8000/health>
- RAG readiness: <http://localhost:8000/api/rag/health> (requires the demo token)
- Finance Agent: `POST http://localhost:8000/api/agents/finance/evaluate` (requires the same bearer token)
- Compliance Agent: `POST http://localhost:8000/api/agents/compliance/evaluate` (requires the same bearer token)
- Vendor Research Agent: `POST http://localhost:8000/api/agents/vendor-research/evaluate` (requires the same bearer token)
- Procurement Coordinator: `POST http://localhost:8000/api/agents/procurement/evaluate` (requires the same bearer token)
- Interactive API docs: <http://localhost:8000/docs>

To stop either development server, press `Ctrl+C` in its terminal. To leave the Python environment, run `deactivate`.

## Finance Agent

The Finance Agent uses plain Python tools for arithmetic and returns a structured report. It calculates quote totals, checks stated totals and line-item math, compares quotes and payment terms, calculates the gap to the next-lowest quote, and checks a supplied budget snapshot. It does not approve purchases or invent missing budget data.

Send `purchase_request_id`, `quotes`, and optionally a `budget` snapshot to `/api/agents/finance/evaluate`. For example:

```json
{
  "purchase_request_id": "PR-DEMO-001",
  "budget": {
    "currency": "USD",
    "allocated_amount": "50000.00",
    "committed_amount": "12000.00"
  },
  "quotes": [
    {
      "vendor_name": "Example Supplier",
      "currency": "USD",
      "line_items": [
        {
          "description": "Workstation",
          "quantity": 2,
          "unit_price": "1500.00",
          "stated_line_total": "3000.00"
        }
      ],
      "tax_amount": "240.00",
      "shipping_amount": "50.00",
      "discount_amount": "0.00",
      "stated_total": "3290.00",
      "payment_terms": "Net 30"
    }
  ],
  "policy_question": "What approvals are required for purchases over the department budget?"
}
```

The budget snapshot must be supplied by the caller until an authoritative budget data source is connected. `policy_question` is optional; when present, matching passages are retrieved from the shared RAG index and returned with document and page references. Verify those sources before treating a passage as an active policy.

## Compliance Agent

The Compliance Agent evaluates explicit structured requirements and supplied vendor facts. It checks vendor status, certification evidence and expiry, quote validity, warranty minimums, bid counts, and approval records. Use `pass`, `fail`, and `needs_review` findings to see the result of each check. Missing evidence is not treated as a pass.

Policy and contract searches are optional. They return RAG passages with document and page references. Policy passages are evidence for a reviewer; they do not automatically become executable rules. Contract review includes a small keyword scan for candidate clauses and requires a human to review the original contract.

Example request for `POST /api/agents/compliance/evaluate`:

```json
{
  "purchase_request_id": "PR-DEMO-001",
  "assessment_date": "2026-12-08",
  "purchase_amount": "3290.00",
  "currency": "USD",
  "vendors": [
    {
      "vendor_name": "Example Supplier",
      "status": "active",
      "status_evidence_reference": "vendor-registry record VEN-1001",
      "quote_valid_until": "2027-01-31",
      "quote_evidence_reference": "quotation.pdf, page 2",
      "warranty_months": 24,
      "warranty_evidence_reference": "quotation.pdf, page 3",
      "certifications": [
        {
          "name": "SOC 2",
          "verification_status": "verified",
          "valid_until": "2027-06-30",
          "evidence_reference": "SOC2-report.pdf, page 1"
        }
      ]
    }
  ],
  "requirements": {
    "policy_reference": "Procurement Policy v2.1, section 4",
    "required_certifications": ["SOC 2"],
    "certification_expiry_required": true,
    "minimum_bid_count": 1,
    "minimum_warranty_months": 12,
    "approval_requirement": {
      "amount_threshold": "2500.00",
      "required_role": "Finance Manager"
    }
  },
  "approvals": [
    {
      "role": "Finance Manager",
      "status": "approved",
      "approver_name": "Demo Approver",
      "evidence_reference": "approval record APR-204"
    }
  ],
  "policy_question": "What certifications are required for suppliers?",
  "contract_question": "Find warranty, liability, and renewal clauses."
}
```

Vendor status, certification verification, policy requirements, and approval records are caller-supplied facts in this first version; the endpoint does not connect to an authoritative vendor registry or approvals database. Add evidence references for recorded facts. The RAG index is shared and not separated into policy and contract collections, so verify every citation before relying on it.

## Vendor Research Agent

The Vendor Research Agent compares structured supplier quotes, reuses the Finance Agent's landed-cost checks, flags same-currency price outliers when at least three quotes are available, checks delivery against an optional SLA, and calculates on-time delivery rates only from sufficiently complete, referenced history. Quote and history facts are supplied in the request for now.

Use `POST /api/agents/vendor-research/evaluate`; `/docs` shows its request schema. Prices are ranked only within each currency. The agent reports unknown or incomplete history instead of inventing a reliability score.

## Procurement Coordinator

The Coordinator can extract item, quantity, budget, specifications, and deadline from `request_text` with Gemini, or accept `request_details` directly. It checks the supplied inventory snapshot first, searches supplied previous-order records, and delegates sourcing checks to the Finance, Compliance, and Vendor Research Agents. Missing intake details lead to a clarification response. If stock is sufficient, supplier sourcing is skipped. Quotes are checked against the external quantity needed after available stock is deducted.

When a provisional supplier passes the supplied checks, the Coordinator returns `awaiting_human_approval` and creates no order. Resubmit the same request with its `purchase_request_id` and `human_approval` set to `approved` or `rejected`; an approved request returns a response-only mock purchase order. Workflow state and snapshots are not saved yet. Inventory, previous orders, vendor data, approvals, and budget snapshots are request inputs until connected to authoritative data sources. Optional policy or contract searches use the shared RAG database. Natural-language parsing needs `GEMINI_API_KEY`; structured `request_details` can be used without calling Gemini.

See the [visual Orchestrator workflow guide](docs/orchestrator-langgraph-workflow.md) for the node flow, decisions, state, HITL pause, and current LangGraph implementation status.

## Shared cloud database for the team

For team development and the presentation deployment, use one managed PostgreSQL project with pgvector (for example, Supabase). Teammates do not need to install PostgreSQL or Docker to use this shared database.

1. Create one Supabase project for the team.
2. In the Supabase Dashboard, enable the `vector` extension under **Database → Extensions**.
3. Open **Connect** in the project dashboard and copy a PostgreSQL connection string. Choose the connection mode recommended for your backend host; use the session pooler if that host requires IPv4 and the direct connection is unreachable.
4. Apply `backend/app/db/migrations/001_rag_ingestion.sql` in Supabase's SQL Editor, then apply `002_rag_model_aware_dedup.sql`. These create the RAG tables, model-aware document uniqueness, and HNSW vector index.
5. Set `DATABASE_URL`, `GEMINI_API_KEY`, and a strong `RAG_API_TOKEN` in `backend/.env` for local development and in the backend host's secret settings for deployment.

Keep these values out of the frontend and Git. Everyone then uses the same cloud database; changes are shared with the team. The browser sends only the demo token to the API, never the database or Gemini credentials.

Supabase supports pgvector as a PostgreSQL extension, and its dashboard provides the database connection string. See [Supabase's pgvector guide](https://supabase.com/docs/guides/ai/vector-columns) and [connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres).

## Optional local PostgreSQL with pgvector

Use this only if you want a local database, such as when offline. It requires Docker Desktop.

```bash
cp backend/.env.example backend/.env
docker compose --env-file backend/.env up -d db
```

The database is available at `localhost:5432`. The initialization script enables the `vector` extension. A named Docker volume keeps local database files between restarts.

Stop the database and keep its data:

```bash
docker compose down
```

To remove the database and its stored data too:

```bash
docker compose down --volumes
```

## Repository layout

```text
iit_bhu_hackathon/
├── frontend/                  # React + Vite application
│   └── src/
│       ├── components/        # Feature UI components
│       ├── context/           # Shared client state
│       ├── data/              # Demo data
│       ├── layouts/
│       ├── pages/
│       ├── services/          # Frontend API client and service wrappers
│       └── utils/
├── backend/
│   ├── app/
│   │   ├── agents/            # Specialist agents and Procurement Coordinator
│   │   ├── api/               # RAG routes and demo-token gate
│   │   ├── core/              # Settings and shared configuration
│   │   ├── db/                # PostgreSQL access and RAG migrations
│   │   ├── guardrails/        # Planned policy checks and approval gates
│   │   ├── schemas/           # Planned request/response models
│   │   ├── services/          # RAG ingestion, retrieval, and generation
│   │   ├── tools/             # Deterministic finance, compliance, and quote tools
│   │   └── main.py            # FastAPI app and health endpoints
│   ├── tests/
│   ├── .env.example           # Local configuration template
│   └── requirements.txt
├── docs/                      # Project and architecture notes
├── evals/                     # Planned agent evaluations
├── fixtures/                  # Planned synthetic demo data
├── docker-compose.yml         # Local PostgreSQL + pgvector service
└── .gitignore
```

## Configuration and API wiring

The frontend API client uses `VITE_API_BASE_URL` when set; otherwise it uses `/api`. Vite proxies `/api/rag` to FastAPI on port `8000`; other `/api` calls still proxy to port `5000`.

`backend/.env.example` provides local PostgreSQL settings for Docker Compose and placeholders for the Gemini key and demo token. For cloud development, set `DATABASE_URL` in your untracked `backend/.env` to the team's managed database connection string. Do not put real credentials in source control; local `.env` files are ignored by Git.

## Development notes

- Keep sample procurement records synthetic; do not commit real vendor or financial data to `fixtures/`.
- Require policy checks and a human approval step before an agent can make a consequential purchasing decision.
- Run backend unit tests from `backend/` with `uv run --active python -m unittest discover -s tests`.
- The shared demo token is an access gate, not production user authentication.

