# ProcurePilot

ProcurePilot is a procurement workflow prototype for managing purchase requests, vendors, quotations, inventory, approvals, finance, and compliance. The repository contains a React + Vite frontend and a FastAPI backend with RAG and rule-based procurement agents.

## Current status

- Vendor, purchase request, inventory, and quotation records are served by FastAPI and stored in Supabase Postgres.
- The AI Workspace runs the procurement coordinator on saved records and stores workflow results in Postgres.
- The coordinator pauses at `awaiting_human_approval`. Approval and mock purchase order creation are currently blocked until authenticated reviewer roles are implemented.
- RAG upload, retrieval, grounded answers, and vector health routes are under `/api/rag` and use Postgres with pgvector.
- RAG routes require `RAG_API_TOKEN`. Procurement agent routes have model request rate limits but no user authentication; they are intended for the hackathon demo environment.
- Some dashboard analytics, activity feeds, stock movement history, and alerts are still sample or browser-session data. Uploaded quotation PDFs are not uploaded or OCR-parsed by the quotation form; it saves the entered quote details and the PDF filename/size.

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
uv venv --python 3.12 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
uv run --active uvicorn app.main:app --reload --port 8000
```

PDF ingestion extracts embedded text first and uses PyMuPDF + Tesseract OCR on pages with little or no embedded text. The OCR fallback currently uses English (`eng`). On macOS, install Tesseract with `brew install tesseract`; on a deployment host, install Tesseract and its English language data in the backend runtime. The RAG health endpoint reports upload dependencies as unavailable if Tesseract is missing.

Set `DATABASE_URL` to the Supabase PostgreSQL connection string in `backend/.env`. The model-backed agents and RAG generation now use the LiteLLM proxy configured by `LITELLM_PROXY_URL` and `LITELLM_MASTER_KEY`; see `backend/litellm_config.yaml` for the model aliases and provider keys. Embeddings still use `GEMINI_API_KEY`. Set `RAG_API_TOKEN` for RAG upload/chat. Generate a demo token on macOS with:

```bash
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Enter that token in the AI Workspace's **Demo access key** field for RAG requests. It stays in the browser tab's session storage and is sent as a bearer token to the backend.

To send agent runs to LangSmith, set `LANGSMITH_TRACING=true`, `LANGSMITH_API_KEY`, and `LANGSMITH_PROJECT` in `backend/.env` (the endpoint defaults to `https://api.smith.langchain.com`). Existing `LANGCHAIN_TRACING_V2`, `LANGCHAIN_API_KEY`, `LANGCHAIN_ENDPOINT`, and `LANGCHAIN_PROJECT` names are also accepted. Restart the backend after changing these values. Procurement coordinator and specialist API runs will appear as traces in the configured project; this does not register agents as LangSmith Deployments. Traces include request and response data, so enable them only for data you are permitted to send to LangSmith.

Check the backend with:

- Health endpoint: <http://localhost:8000/health>
- RAG readiness: <http://localhost:8000/api/rag/health> (requires the demo token)
- Procurement data routes: `/api/vendors`, `/api/requests`, `/api/inventory`, and `/api/quotes`
- Saved procurement evaluation: `POST /api/agents/procurement/requests/{request_id}/evaluate`
- Workflow history: `GET /api/agents/procurement/workflows`
- Specialist API docs: <http://localhost:8000/docs> (agent endpoints do not require the RAG token)
- Interactive API docs: <http://localhost:8000/docs>

`POST /api/requests` accepts an optional UUID `Idempotency-Key` header. The frontend reuses a key for retries of the same pending request; replaying the key and body returns the original request, while reusing a key with a different body returns 409. A new key creates a distinct request even when its fields match another request. Clients that omit the header remain compatible but do not receive duplicate protection.

To stop either development server, press `Ctrl+C` in its terminal. To leave the Python environment, run `deactivate`.

## Voice input in New Purchase Request

The microphone button in **New Purchase Request → Chat with Agent** starts a LiveKit voice session. Spoken words go through the same procurement intake conversation as typed messages; the assistant's reply appears in chat and is spoken back. The workflow still stops at the human-review gate.

1. Create a LiveKit Cloud project and copy its **WebSocket URL**, **API key**, and **API secret** into `backend/.env` as `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`. The URL starts with `wss://`. Keep the secret out of the frontend and Git.
2. Install backend dependencies with `uv pip install -r requirements.txt` inside `backend/.venv` (or run the backend setup above).
3. In a **third terminal**, start the voice worker. If your terminal prompt already ends in `backend`, run only these commands (do not `cd backend` again):

   ```bash
   source .venv/bin/activate
   python -m app.voice.agent start
   ```

   For auto-reload, install the LiveKit CLI (`brew install livekit-cli` on macOS), then run `lk agent dev --deployment production app/voice/agent.py` from `backend/`. The `--deployment production` option is needed because the app's token dispatch targets the default production agent; the CLI's plain `dev` command uses an isolated development deployment. The older `python -m app.voice.agent dev` command still works but prints a deprecation warning.

4. Keep the FastAPI server and frontend running, open the New Purchase Request page, click the microphone, allow browser microphone access, and speak. Click the microphone again or **End voice conversation** to disconnect. Typing still works in the same chat.

The worker uses LiveKit Inference for speech recognition and speech synthesis, so separate STT/TTS provider keys are not needed. LiveKit usage may incur project charges. Voice requires the backend, worker, and browser to reach the same LiveKit project. The `/api/voice/session` token route follows the app's existing demo-only, unauthenticated API model; add user authentication and rate limiting before a public production deployment. The browser should use `localhost` or HTTPS for microphone permission.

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

The Coordinator can extract item, quantity, budget, specifications, and deadline from `request_text` through LiteLLM, or accept `request_details` directly. It checks the supplied inventory snapshot first, searches supplied previous-order records, and delegates sourcing checks to the Finance, Compliance, and Vendor Research Agents. Missing intake details lead to a clarification response. If stock is sufficient, supplier sourcing is skipped. Quotes are checked against the external quantity needed after available stock is deducted.

When a provisional supplier passes the supplied checks, the Coordinator returns `awaiting_human_approval` and creates no order. The app's database-backed route loads the saved purchase request, matching inventory, vendors, and their saved quotes, then persists each evaluation in `procurement_workflows`. Approval attempts return 403 until reviewer authentication and authorization are implemented; no mock order is created. This demo uses the request estimate as its budget ceiling and a basic two-bid baseline; it does not yet connect to an authoritative company budget or policy system. Natural-language parsing needs the configured LiteLLM proxy; the saved-record workflow uses structured request data.

## End-to-end app walkthrough

With the backend and frontend running, enter data in this order:

1. Open **Vendors** and register at least two vendors. Set their status to **Active**.
2. Open **New Purchase Request** and create a request. Remember the item name, quantity, and request ID.
3. For a supplier recommendation, add the same item to **Inventory**, even if its available quantity is `0`. The product name should match the request item name so the coordinator can verify the stock shortfall. If inventory is missing or mismatched, the workflow will not recommend a supplier.
4. Open **Quotations** and add one quote per vendor, selecting the same purchase request. Enter tax and delivery charges; enter `0` if the quote has no such charge. For a partial-stock request, quote the quantity still needed from suppliers.
5. Open **AI Workspace → Start New Workflow**, select the saved request, and run the evaluation. Read the recommendation, finance, and compliance findings.
6. If the workflow asks for human review, inspect the recommendation. The approval buttons currently return 403 because reviewer authentication has not been implemented; no mock order can be created.

The quote form currently stores entered fields plus the chosen PDF's name and size. It does not upload or parse the PDF contents. Add an actual policy document through the RAG document upload flow if you want RAG evidence in chat.

See the [visual Orchestrator workflow guide](docs/orchestrator-langgraph-workflow.md) for the node flow, decisions, state, HITL pause, and current LangGraph implementation status.

## Shared cloud database for the team

For team development and the presentation deployment, use one managed PostgreSQL project with pgvector (for example, Supabase). Teammates do not need to install PostgreSQL or Docker to use this shared database.

1. Create one Supabase project for the team.
2. In the Supabase Dashboard, enable the `vector` extension under **Database → Extensions**.
3. Open **Connect** in the project dashboard and copy a PostgreSQL connection string. Choose the connection mode recommended for your backend host; use the session pooler if that host requires IPv4 and the direct connection is unreachable.
4. Apply `backend/app/db/migrations/001_rag_ingestion.sql`, `002_rag_model_aware_dedup.sql`, and `003_procurement_app.sql` in Supabase's SQL Editor, in that order. The third migration creates the app's vendor, request, inventory, quote, and workflow tables.
5. Apply the remaining procurement migrations, including `004_supplier_catalogue.sql`, `005_catalogue_search_indexes.sql`, and `006_purchase_request_idempotency.sql`, in order after migration 003.
6. Set `DATABASE_URL`, `GEMINI_API_KEY`, and a strong `RAG_API_TOKEN` in `backend/.env` for local development and in the backend host's secret settings for deployment.

For an existing database with migrations 001–005 applied, run migration 006 from `backend/` with the configured `DATABASE_URL`:

```bash
uv run --active python -c "from pathlib import Path; from app.db.session import get_engine; engine=get_engine(); connection=engine.connect(); transaction=connection.begin(); connection.exec_driver_sql(Path('app/db/migrations/006_purchase_request_idempotency.sql').read_text(encoding='utf-8')); transaction.commit(); connection.close()"
```

The migration only adds nullable columns, a unique index, and a check constraint. Existing purchase request rows are retained.

Keep database and Gemini credentials out of the frontend and Git. Everyone then uses the same cloud database; changes are shared with the team. The browser talks to FastAPI and never receives the database credentials.

For deployment on separate frontend/backend hosts, set `VITE_API_BASE_URL` to the deployed backend URL in the frontend host and set `CORS_ORIGINS` in the backend environment to the exact deployed frontend origin(s), comma separated. Keep `DATABASE_URL` only in the backend secret settings. The demo agent/data endpoints do not have user authentication yet; do not expose them as a production procurement system without adding authentication and authorization.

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

