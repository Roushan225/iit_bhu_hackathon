# ProcurePilot

### Intelligent sourcing, evidence-backed procurement, and accountable human review.

ProcurePilot is a procurement workflow prototype that brings purchase intake, inventory checks, supplier evaluation, finance and compliance checks, and policy-document search into one workspace. Its coordinator combines deterministic checks with model-assisted language tasks and stops at a human-review boundary.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)

> **Prototype status:** This is a hackathon and development demo. Procurement data and model-assisted recommendations require human verification. Reviewer authentication and authorized approval are not implemented, so the workflow does not create purchase orders.

---

## 🌐 Live Deployments

No public frontend or backend deployment URL is configured in this repository. Use the local URLs in [Local Development & Quick Start](#local-development--quick-start) when running the app on your machine.

| Service | URL |
| --- | --- |
| Frontend | Not published in this repository |
| Backend API | Not published in this repository |
| Local API health | `http://localhost:8000/health` |
| Local API docs | `http://localhost:8000/docs` |

---

## 📸 Platform Overview & Core Engines Showcase

The screenshots below cover every image currently in `docs/screenshots/`. Together, they show the main procurement journey from the dashboard and intake conversation through inventory, supplier records, and the review handoff. Figures and sample records visible in the UI are illustrative and are not operational performance claims.

<p align="center">
  <img src="docs/screenshots/overview.png" alt="ProcurePilot overview dashboard with procurement summary and navigation" width="100%">
  <br><strong>01 · Procurement overview</strong><br><em>Dashboard entry point for requests, suppliers, inventory, and quote activity.</em>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/newReq.png" alt="New purchase request screen with assistant chat and direct form" width="100%"><br><strong>02 · Purchase request intake</strong><br>Start from a direct form or describe the need to the procurement assistant. The screen also exposes the optional microphone control.</td>
    <td width="50%"><img src="docs/screenshots/AIworkspace.png" alt="AI Workspace showing procurement document chat and upload controls" width="100%"><br><strong>03 · AI Workspace</strong><br>Ask questions about uploaded procurement documents and inspect supporting source chunks. RAG access uses the configured demo token.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/inventory.png" alt="Inventory management page with stock levels, alerts, and category summaries" width="100%"><br><strong>04 · Inventory management</strong><br>Review stock levels, low-stock and out-of-stock indicators, category summaries, and inventory actions. Some movement history and alerts may be sample data.</td>
    <td width="50%"><img src="docs/screenshots/vendor.png" alt="Vendor directory with supplier cards, filters, and recorded performance summaries" width="100%"><br><strong>05 · Supplier directory</strong><br>Browse supplier records, filter the directory, and inspect the recorded terms and performance summaries.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/newVendor.png" alt="Register new vendor form for contact, commercial terms, and supplier status" width="100%"><br><strong>06 · Vendor registration</strong><br>Capture supplier contact details, category, commercial terms, status, and optional notes.</td>
    <td width="50%"><img src="docs/screenshots/HumanApp.png" alt="Human approvals page showing a pending provisional supplier recommendation" width="100%"><br><strong>07 · Human review handoff</strong><br>Inspect a provisional recommendation before a decision. The screenshot shows review controls, but backend approval currently fails closed with HTTP 403 until reviewer authorization is implemented.</td>
  </tr>
</table>

---

## 📌 Executive Summary

Procurement requests often begin with incomplete details and require teams to check stock, compare suppliers, verify quote arithmetic and terms, and consult policy documents before making a decision. When those checks are spread across separate tools, it is harder to see which facts support a recommendation and where a person must take over.

ProcurePilot gives that process a shared interface and API. The intake assistant gathers request details; the coordinator checks supplied inventory and supplier data, then calls finance, compliance, and vendor-research specialists. Deterministic tools handle arithmetic, explicit requirement checks, and quote comparisons. The document assistant retrieves policy evidence and cites source chunks. The coordinator records its result and pauses for review when a recommendation is ready.

The current version is intentionally bounded: operational facts depend on the configured database and supplied evidence, some dashboard panels still use sample or browser-session data, and authenticated reviewer decisions are unavailable. It is a decision-support prototype, not an autonomous purchasing system.

## 🎯 Core USP

| Capability | What the implementation does | Boundary |
| --- | --- | --- |
| Procurement orchestration | Checks intake details and stock, discovers supplier offers, and delegates finance, compliance, and vendor research. | Recommendations depend on the saved request, inventory evidence, catalogue/quote data, and configured model gateway. |
| Deterministic finance and compliance checks | Calculates line and landed totals, compares quotes and budget snapshots, and checks explicit requirements such as bid count, vendor status, certifications, quote validity, warranty, and supplied approval records. | Budgets, policy requirements, and many vendor facts are supplied inputs; they are not connected to an authoritative corporate finance or vendor-risk system. |
| Inventory-aware sourcing | Uses available and reserved quantities to calculate a supplier shortfall; may skip sourcing when evidenced stock covers demand. | A stock row needs a source/evidence reference to be treated as verified by the coordinator. |
| Evidence-backed document Q&A | Ingests PDF, DOCX, and TXT documents, retrieves relevant chunks, and returns answers with document and page references. | The shared index is not partitioned by policy, contract, tenant, or user. Citations still require reviewer judgment. |
| Split sourcing | Searches for a minimum-cost allocation across eligible offers, with up to three suppliers. | Offer quantities, prices, minimum order quantities, and evidence must be correct and confirmed. A split plan is a recommendation, not an order. |
| Human review boundary | The coordinator returns `awaiting_human_approval` for a provisional recommendation and fails closed when an approval decision is submitted. | Reviewer identity/roles are not implemented; approval endpoints return HTTP 403 and no purchase order is created. |
| Voice-assisted intake | Can connect the browser intake chat to a LiveKit room and an embedded voice worker. | Requires LiveKit credentials and network access; this only assists intake and does not authorize procurement. |

---

## 🏛️ System Architecture

Solid arrows show implemented request or data paths. Dashed arrows show optional integrations that need credentials or external services.

```mermaid
flowchart LR
  subgraph Browser[Browser · React and Vite]
    UI[Dashboard and procurement pages]
    Intake[Form and chat intake]
    Workspace[AI Workspace and RAG chat]
    Mic[Voice client · optional]
  end

  subgraph API[FastAPI backend]
    Middleware[CORS · correlation IDs · rate limits]
    DataRoutes[Vendor · request · inventory · quote APIs]
    AgentRoutes[Finance · compliance · research · coordinator APIs]
    RagRoutes[RAG ingest · retrieve · generate APIs]
    VoiceRoute[Voice session API]
    Coordinator[Procurement Coordinator]
    Specialists[Finance · Compliance · Vendor Research]
    Checks[Deterministic tools · policy guardrails · split optimizer]
    RagService[Document extraction · retrieval · grounded generation]
    VoiceWorker[Embedded LiveKit worker · when configured]
  end

  subgraph Services[External or optional services]
    Gateway[LiteLLM proxy]
    Providers[OpenRouter models · Gemini fallback]
    Gemini[Gemini embeddings]
    LiveKit[LiveKit Cloud]
    Trace[Logfire · optional]
    LangSmith[LangSmith tracing · optional]
  end

  subgraph Storage[Configured PostgreSQL]
    AppDB[(Procurement records and workflow history)]
    VectorDB[(RAG documents and pgvector embeddings)]
  end

  UI --> Middleware
  Intake --> Middleware
  Workspace --> Middleware
  Mic --> VoiceRoute
  Middleware --> DataRoutes
  Middleware --> AgentRoutes
  Middleware --> RagRoutes
  DataRoutes <--> AppDB
  AgentRoutes --> Coordinator
  Coordinator --> Checks
  Coordinator --> Specialists
  Specialists --> Checks
  Coordinator <--> AppDB
  RagRoutes --> RagService
  RagService <--> VectorDB
  RagService -. generation .-> Gateway
  RagService -. embeddings .-> Gemini
  Coordinator -. language tasks .-> Gateway
  Specialists -. model explanations .-> Gateway
  Gateway -. configured model routes .-> Providers
  VoiceRoute --> VoiceWorker
  VoiceWorker <--> LiveKit
  API -. telemetry when configured .-> Trace
  AgentRoutes -. traces when enabled .-> LangSmith
```

The LLM gateway uses aliases in `backend/litellm_config.yaml`; that file routes the configured aliases to OpenRouter models and a Gemini fallback. Gemini embeddings are requested directly for RAG. The database is PostgreSQL with pgvector enabled for document search. Logfire and LangSmith are optional observability integrations.

## 🚀 Key Features & Detailed Breakdown

### Procurement Dashboard

The React workspace summarizes procurement activity and links to requests, vendors, inventory, quotations, approvals, purchase orders, analytics, and the AI Workspace. Some charts, alerts, activity, and movement histories are sample or browser-session data; the dashboard is not a single source of truth for every metric.

### Purchase Request Management

Requests can be entered through the direct form or assistant-led intake. Saved requests are served by FastAPI and PostgreSQL. The API accepts an optional `Idempotency-Key` UUID on `POST /api/requests`: retrying the same key and body returns the original request, while reusing the key with a different body returns HTTP 409. A new key creates a separate request.

### AI Procurement Intake and Voice Agent

The intake chat gathers item, quantity, budget, specifications, and deadline; it can use catalogue and stock context to clarify a request before submission. Natural-language extraction uses the configured LiteLLM gateway. Voice uses LiveKit when `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are configured. The FastAPI lifespan starts and stops the worker automatically by default when valid credentials are present; set `VOICE_WORKER_AUTOSTART=false` to disable this behavior. The browser still supports typed chat without voice credentials.

### Procurement Coordinator

The coordinator accepts structured details or extracts them from request text. It checks inventory evidence, considers prior-order context when supplied, discovers offers for saved requests, delegates specialist checks, and can return a single-supplier recommendation or a split plan across up to three suppliers. It persists saved workflow results in `procurement_workflows`. Missing data can lead to clarification, stock confirmation, offer confirmation, or quote collection. The saved workflow uses a two-bid demo baseline and the request estimate as its budget snapshot; it is not linked to an authoritative company budget or policy service.

### Finance Agent

The finance endpoint uses Python calculations to recompute line totals, compare stated and calculated totals, compare quote costs and payment terms, and assess a caller-supplied budget snapshot. An optional policy question can retrieve document evidence. A budget snapshot must be supplied by the caller; the agent does not approve a purchase or fetch a live budget.

### Compliance Agent

The compliance endpoint evaluates explicit structured requirements and supplied vendor facts. Checks include vendor status, evidence references, certifications and expiry, quote validity, warranty, minimum bid count, and supplied approval records. Findings distinguish `pass`, `fail`, and `needs_review`; missing evidence is not treated as a pass. Policy passages and keyword-matched contract clauses are supporting evidence, not executable rules or a substitute for reviewing the original document.

### Vendor Research Agent

The vendor-research endpoint compares structured quotes, checks same-currency outliers when there are enough quotes, can compare delivery against an optional service-level target, and calculates delivery reliability only from sufficiently complete referenced history. Inputs such as quotes and supplier history are supplied or stored facts; prices are ranked within currency.

### RAG Document Intelligence

The RAG service accepts PDF, DOCX, and TXT files up to the configured upload limit (20 MiB by default), extracts and chunks text, creates Gemini embeddings, and stores chunks in PostgreSQL/pgvector. Scanned PDFs use PyMuPDF and Tesseract OCR with English language data. Retrieval and grounded generation return source labels and document/page references; when evidence is insufficient, the answer path can abstain. All RAG routes require the shared `RAG_API_TOKEN`. The shared index is not tenant- or collection-isolated.

### Inventory and Supplier Management

The application API stores vendors, inventory items, requests, quotes, and supplier catalogue offers. Catalogue import is CSV-based; imported offers have a confirmation step before sourcing can rely on them. Inventory checks account for on-hand and reserved quantities. Procurement matching depends on item identity, quote terms, availability, and the quality of recorded evidence.

### Human Approval Workflow

The coordinator pauses at `awaiting_human_approval`; the UI can present the recommendation for review. The backend's reviewer authorization is deliberately fail-closed and currently returns HTTP 403 when an approval decision is submitted. Therefore, approval/rejection cannot complete and mock purchase order creation is not available through the current authenticated workflow.

### Idempotent Request Submission

`POST /api/requests` supports the UUID `Idempotency-Key` header and stores the key with the request. It protects retries of request creation; it is not a general idempotency guarantee for all API actions.

### Observability and LLM Gateway

Model-backed tasks share an OpenAI-compatible client for the configured LiteLLM proxy, with per-peer in-memory model-request rate limiting. Logfire instrumentation is enabled when configured and includes input scrubbing. LangSmith tracing can be enabled for agent runs. Traces may still contain business context; enable external telemetry only for data approved for that service.

---

## 🔄 End-to-End Procurement Workflow

```mermaid
flowchart TD
  A[Describe need in form or intake chat] --> B[Review and submit request]
  B --> C[Save request in PostgreSQL]
  C --> D[Load request and check inventory evidence]
  D --> E{Stock verified and sufficient?}
  E -- Yes --> F[Return internal-inventory result]
  E -- No or shortfall --> G[Find matching supplier offers and saved quotes]
  G --> H{Offer facts and minimum data available?}
  H -- No --> I[Ask for clarification, stock evidence, or offer confirmation]
  I --> G
  H -- Yes --> J[Run finance, compliance, and vendor research checks]
  J --> K[Rank eligible quotes or calculate split plan]
  K --> L{Recommendation passes supplied checks?}
  L -- No --> M[Return findings and missing evidence]
  L -- Yes --> N[Persist provisional recommendation]
  N --> O[Pause at awaiting_human_approval]
  O --> P[Reviewer authorization unavailable · API returns 403]
  P --> Q[No approval completion and no purchase order]
```

An internal-stock result or supplier recommendation is an evaluation outcome. The current app does not complete the approval gate or issue a purchase order.

## 🧰 Technology Stack

| Area | Verified technologies |
| --- | --- |
| Frontend | React 19, Vite 6, React Router, Tailwind CSS 4, Motion, XYFlow |
| Backend | Python, FastAPI, Pydantic Settings, Uvicorn, SQLAlchemy, Alembic |
| Database | PostgreSQL, psycopg 3, pgvector; Supabase is documented as a managed PostgreSQL option |
| Procurement logic | Python finance/compliance/vendor-research tools, coordinator, guardrails, split optimizer |
| LLM gateway | LiteLLM proxy with configured OpenRouter aliases and Gemini fallback |
| RAG | Gemini embeddings, PDF/DOCX/TXT extraction, PyMuPDF, PyPDF, python-docx, Tesseract OCR, pgvector |
| Voice | LiveKit Agents, LiveKit API, `livekit-client` |
| Observability | Logfire and optional LangSmith tracing |

## 🔌 API Reference

Base URL for local development: `http://localhost:8000`. The complete interactive schema is available at `/docs` when the backend is running. Agent endpoints are rate-limited by client peer; RAG routes additionally require a bearer `RAG_API_TOKEN`.

### Health

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Process health check. |
| `GET` | `/health/db` | Check PostgreSQL connectivity. |
| `GET` | `/health/vector` | Check the pgvector extension and vector search. |

### Application data

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET`, `POST` | `/api/vendors` | List and create vendors. |
| `GET`, `PUT`, `DELETE` | `/api/vendors/{identifier}` | Read, update, and delete a vendor. |
| `PATCH` | `/api/vendors/{identifier}/status` | Change vendor status. |
| `GET` | `/api/vendors/{identifier}/performance` | Read stored vendor performance information. |
| `GET` | `/api/vendors/catalogue` | List supplier offers. |
| `POST` | `/api/vendors/catalogue/import` | Import a supplier catalogue CSV. |
| `PATCH` | `/api/vendors/catalogue/{offer_id}` | Confirm or update a catalogue offer. |
| `GET`, `POST` | `/api/requests` | List and create purchase requests. Creation accepts optional UUID `Idempotency-Key`. |
| `GET` | `/api/requests/{request_id}` | Read a purchase request. |
| `PATCH` | `/api/requests/{request_id}/status` | Update request status. |
| `GET` | `/api/inventory` | List inventory. |
| `PUT`, `DELETE` | `/api/inventory/{sku}` | Save or delete an inventory item. |
| `GET`, `POST` | `/api/quotes` | List and create supplier quotes. |
| `PATCH` | `/api/quotes/{quote_id}/status` | Update quote status. |

### Agents and workflows

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/agents/finance/evaluate` | Recalculate and compare quote costs; check an optional supplied budget and policy evidence. |
| `POST` | `/api/agents/compliance/evaluate` | Evaluate supplied vendor facts against explicit requirements. |
| `POST` | `/api/agents/vendor-research/evaluate` | Compare supplied supplier quotes and delivery history. |
| `POST` | `/api/agents/procurement/evaluate` | Run the coordinator with a submitted evaluation payload. |
| `POST` | `/api/agents/procurement/requests/{request_id}/evaluate` | Evaluate and persist a saved request workflow. |
| `POST` | `/api/agents/procurement/requests/{request_id}/resume` | Save missing inline data and resume a saved workflow. |
| `POST` | `/api/agents/procurement/requests/{request_id}/evaluate-stream` | Stream saved workflow progress over server-sent events. |
| `POST` | `/api/agents/procurement/requests/{request_id}/resume-stream` | Stream resume progress over server-sent events. |
| `POST` | `/api/agents/procurement/intake-chat` | Continue an intake conversation. |
| `POST` | `/api/agents/procurement/intake-chat-stream` | Stream intake conversation events. |
| `GET` | `/api/agents/procurement/workflows` | List saved procurement workflow history. |

### RAG and voice

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/rag/health` | Report document, embedding, database, and vector readiness. Requires bearer token. |
| `POST` | `/api/rag/ingest` | Upload and ingest PDF, DOCX, or TXT evidence. Requires bearer token. |
| `POST` | `/api/rag/retrieve` | Retrieve relevant source chunks. Requires bearer token. |
| `POST` | `/api/rag/generate` | Generate an answer from retrieved evidence. Requires bearer token. |
| `POST` | `/api/voice/session` | Create a short-lived LiveKit room session when voice credentials are configured. |

## 💻 Local Development & Quick Start

### Prerequisites

- Node.js 18 or newer and npm.
- Python 3.12 and [`uv`](https://docs.astral.sh/uv/) for backend dependency management.
- A PostgreSQL database with the `vector` extension. Docker Desktop is optional for a local database; a managed PostgreSQL service such as Supabase is also documented.
- Tesseract OCR with English language data only if scanned-PDF OCR is needed.
- Gemini and LiteLLM provider configuration for model-backed workflows and RAG. LiveKit credentials are optional and only needed for voice.

### Frontend

Run in one terminal from the repository root:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

```bash
cd frontend
npm ci
npm run dev
```

Vite prints the local URL, usually `http://localhost:5173`. The development proxy forwards `/api` requests to `http://127.0.0.1:8000`. For a production build, run `npm run build` from `frontend/` (or `npm.cmd run build` in PowerShell).

### Backend

In a second terminal, prepare configuration only if `backend/.env` does not already exist. Edit that file with your own values; do not replace an existing local `.env`.

**Windows PowerShell** (from the repository root):

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
uv python install 3.12
uv venv --python 3.12 .venv
.venv\Scripts\Activate.ps1
uv pip install -r requirements.txt
uv run --active uvicorn app.main:app --reload --port 8000
```

**macOS/Linux** (from the repository root):

```bash
cd backend
if [ ! -f .env ]; then cp .env.example .env; fi
uv python install 3.12
uv venv --python 3.12 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
uv run --active uvicorn app.main:app --reload --port 8000
```

Open <http://localhost:8000/health> for the process check and <http://localhost:8000/docs> for the API schema. `/health/db` and `/health/vector` check database connectivity and vector search separately.

### Environment configuration

`backend/.env.example` is the variable reference. Keep credentials in the backend environment; never put them in frontend variables or commit real `.env` files.

| Variable | Use |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by the API. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Optional local Compose database settings. Change the sample password for local use. |
| `GEMINI_API_KEY` | Gemini embeddings and the configured LiteLLM fallback. |
| `OPENROUTER_API_KEY` | Provider key used by the model aliases in `litellm_config.yaml`. |
| `LITELLM_PROXY_URL`, `LITELLM_MASTER_KEY` | Backend connection to the LiteLLM proxy. |
| `LITELLM_REQUEST_EXTRACTION_MODEL`, `LITELLM_RAG_GENERATION_MODEL`, `LITELLM_VENDOR_RESEARCH_MODEL`, `LITELLM_FINANCE_MODEL`, `LITELLM_COMPLIANCE_MODEL` | Model aliases for the corresponding tasks. |
| `RAG_API_TOKEN` | Shared bearer token required by all RAG routes. Generate a fresh random value for your environment. |
| `RAG_EMBEDDING_MODEL`, `RAG_CHUNK_SIZE`, `RAG_CHUNK_OVERLAP`, `RAG_MAX_UPLOAD_BYTES`, `RAG_EMBEDDING_BATCH_SIZE`, `RAG_RETRIEVAL_MIN_SIMILARITY` | RAG embedding and ingestion/retrieval settings. Defaults are defined in `backend/app/core/config.py`. |
| `CORS_ORIGINS` | Comma-separated browser origins allowed by the backend. Local Vite origins are the defaults. |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Optional LiveKit room and voice worker credentials. Keep the secret on the backend. |
| `VOICE_WORKER_AUTOSTART` | Defaults to `true`; the worker starts only when LiveKit credentials are valid. |
| `LOGFIRE_TOKEN`, `LOGFIRE_SERVICE_NAME`, `LOGFIRE_ENVIRONMENT` | Optional Logfire telemetry configuration. |
| `LANGSMITH_TRACING`, `LANGSMITH_API_KEY`, `LANGSMITH_ENDPOINT`, `LANGSMITH_PROJECT` | Optional LangSmith tracing. `LANGCHAIN_TRACING_V2`, `LANGCHAIN_API_KEY`, `LANGCHAIN_ENDPOINT`, and `LANGCHAIN_PROJECT` aliases are also accepted. |

`APP_NAME` and `ENVIRONMENT` are present in `.env.example` but are not consumed by the current settings model. `RAG_GENERATION_MODEL` is also a template setting without a current call site; answer generation uses `LITELLM_RAG_GENERATION_MODEL` through the proxy.

Generate a random RAG token with either command, then put its output in `backend/.env`:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

```bash
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

### LiteLLM gateway

Natural-language extraction, specialist explanations, and RAG answer generation use the configured LiteLLM proxy. Start it in a separate terminal from `backend/` with the variables from `backend/.env` available to that process:

```powershell
.venv\Scripts\litellm.exe --config litellm_config.yaml --port 4000
```

```bash
litellm --config litellm_config.yaml --port 4000
```

The config maps the model aliases to OpenRouter and the Gemini fallback. RAG embeddings use Gemini directly. The core API and non-model-backed UI can start without the proxy, but model-backed endpoints need it.

### Database setup and migrations

For shared development, create a PostgreSQL database with pgvector enabled, set `DATABASE_URL`, and apply the SQL files in this order:

1. `backend/app/db/migrations/001_rag_ingestion.sql`
2. `backend/app/db/migrations/002_rag_model_aware_dedup.sql`
3. `backend/app/db/migrations/003_procurement_app.sql`
4. `backend/app/db/migrations/004_supplier_catalogue.sql`
5. `backend/app/db/migrations/005_catalogue_search_indexes.sql`
6. `backend/app/db/migrations/006_purchase_request_idempotency.sql`

The migrations create the RAG and procurement tables and add catalogue and request-idempotency support. For an existing database already through migration 005, apply migration 006 once. Review each SQL file and confirm the target database before applying migrations.

To use the optional local PostgreSQL/pgvector service, from the repository root first create `backend/.env` if needed, then run:

```powershell
docker compose --env-file backend/.env up -d db
```

```bash
docker compose --env-file backend/.env up -d db
```

The database listens on `localhost:5432`; run the migrations above against it. Stop the container with `docker compose down`. `docker compose down --volumes` also deletes its stored database volume.

### RAG setup

Set `DATABASE_URL`, `GEMINI_API_KEY`, `LITELLM_PROXY_URL`, `LITELLM_MASTER_KEY`, and a strong `RAG_API_TOKEN`. Ensure migrations 001–002 have been applied and pgvector is enabled. Scanned PDF fallback requires Tesseract and English language data. The AI Workspace keeps the demo access key in that browser tab's session storage and sends it to the RAG API as a bearer token.

### Voice setup

Create a LiveKit Cloud project and set `LIVEKIT_URL` (a `wss://` URL), `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in `backend/.env`. With all three present and `VOICE_WORKER_AUTOSTART=true`, the FastAPI backend starts and stops the `procurepilot-voice` worker; no separate worker terminal is needed. Set `VOICE_WORKER_AUTOSTART=false` if you manage the worker separately. The browser needs microphone permission on localhost or HTTPS. LiveKit usage may incur provider charges.

## 🧪 Testing & Verification

Run these repository-defined checks from the indicated directories. This README documents commands and coverage areas; it does not report a fresh test run.

| Check | Command | Coverage |
| --- | --- | --- |
| Backend unit tests (from `backend/`) | `uv run --active python -m unittest discover -s tests` | Backend agents, services, route behavior, guardrails, RAG, voice, database startup, and idempotency. |
| Frontend production build (from `frontend/`) | `npm run build` (PowerShell: `npm.cmd run build`) | Vite production bundle. |
| Offline guardrail evaluation (repository root) | `PYTHONPATH=backend python evals/run_guardrails.py` | Synthetic fixed-input checks; see `evals/README.md` for the evaluation method and limits. |

For Windows PowerShell, run the evaluation with `$env:PYTHONPATH = "backend"; python evals/run_guardrails.py`; clear the temporary shell setting afterward with `Remove-Item Env:PYTHONPATH`. The commands above are automated checks. No manual browser verification result is claimed here.

## 🔒 Security Posture & Known Limitations

- **Authentication:** Vendor, request, inventory, quote, finance, compliance, vendor-research, coordinator, and voice-session APIs do not implement user authentication. Model-backed routes have an in-memory per-peer request limit, not user identity or authorization.
- **Approval:** Reviewer authentication and roles are not implemented. Approval decisions fail closed with HTTP 403; no purchase order is created by the current workflow.
- **RAG access:** RAG endpoints require one shared `RAG_API_TOKEN`. This is an access gate, not user authentication or tenant isolation. The document index is shared.
- **Evidence and policy:** RAG answers use retrieved chunks and source references, but uploaded documents and citations require human review. RAG cannot establish live inventory, budgets, permissions, or approval status.
- **Demo data:** Some dashboard analytics, activity feeds, stock-movement history, and alerts are sample or browser-session data. Supplier facts and offer confirmations must be checked against authoritative sources.
- **Quote attachments:** The quotation form stores the selected PDF's filename and size with entered quote details; it does not upload or OCR-parse the quotation PDF. Use the RAG upload flow separately for documents that should be searchable.
- **Observability:** Logfire and LangSmith can send telemetry to external services. Scrubbing is configured in code, but teams must still decide whether business data may be sent to those providers.
- **Deployment:** The project has no verified public deployment URL in its repository documentation. Do not expose the unauthenticated demo APIs as a production procurement system.

## 🗂️ Repository Structure

```text
iit_bhu_hackathon/
├── frontend/
│   ├── src/components/       # Intake, AI workspace, inventory, vendors, quotes, analytics, and UI
│   ├── src/context/          # Shared procurement UI state
│   ├── src/data/              # Demo and sample client data
│   ├── src/pages/             # Dashboard and procurement screens
│   ├── src/services/          # API clients and service wrappers
│   └── vite.config.js         # Local API proxy
├── backend/
│   ├── app/agents/            # Coordinator and specialist agents
│   ├── app/api/routes/        # Application, agent, RAG, and voice APIs
│   ├── app/core/              # Configuration, tracing, and observability
│   ├── app/db/                # PostgreSQL session, SQL, migrations, and catalogue seed utility
│   ├── app/guardrails/        # Input, privacy, policy, RAG, and rate-limit checks
│   ├── app/services/          # Intake, sourcing, gateway, procurement persistence, and RAG
│   ├── app/tools/             # Finance, compliance, orchestration, sourcing, and split logic
│   ├── app/voice/             # LiveKit voice agent and worker lifecycle
│   ├── tests/                 # Backend unit and integration-style tests
│   ├── .env.example           # Backend configuration template
│   └── requirements.txt
├── docs/screenshots/          # Product screenshots
├── evals/                     # Synthetic guardrail evaluation runner and guide
├── fixtures/                  # Synthetic supplier scenarios
├── docker-compose.yml         # Optional local PostgreSQL/pgvector service
└── README.md
```

## 🛣️ Roadmap / Future Improvements

The repository's current boundaries point to these follow-up items:

- Add authenticated reviewer identities and role-based authorization before enabling approval decisions or order creation.
- Connect budget, vendor compliance, and procurement policy checks to authoritative sources rather than caller-supplied snapshots and demo baselines.
- Add tenant- and collection-level access controls for uploaded RAG documents.
- Replace sample dashboard panels with complete, persisted operational data where those views are intended to represent live activity.
- Upload and parse quotation attachments when quote-document extraction is needed.
- Configure and publish a deployment, then document its verified frontend and backend URLs.

## 👥 Team & Credits

The Git history records these author names (roles are not inferred): Somenath Gorai, Roushan225, Roushan Kumar, Mehndi-Hassan28, sanobar-sana, and Sana :). Some names may be aliases for the same contributor; the project maintainers can consolidate and add role descriptions.

---

<p align="center"><sub>ProcurePilot · Procurement intake, sourcing, and evidence-backed review</sub></p>
