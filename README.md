# ProcurePilot

ProcurePilot is a procurement workflow prototype for managing purchase requests, vendors, quotations, inventory, approvals, finance, and compliance. The repository contains a React + Vite frontend and a FastAPI backend with RAG and a first deterministic agent.

## Current status

- The frontend is the main working application and uses local/demo data for most screens.
- The backend includes RAG upload, retrieval, grounded-answer, and health routes under `/api/rag`.
- The AI Workspace includes a document upload and knowledge-chat panel connected to those routes.
- RAG uses Gemini for embeddings and answer generation, and PostgreSQL with pgvector for storage and nearest-neighbor search.
- RAG routes require a shared demo access token. This is a lightweight demo gate, not per-user authentication.
- The Finance Agent has a deterministic quote and budget evaluation endpoint. Vendor Research, Compliance, and multi-agent orchestration are still planned.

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
│   │   ├── agents/            # Finance Agent orchestration
│   │   ├── api/               # RAG routes and demo-token gate
│   │   ├── core/              # Settings and shared configuration
│   │   ├── db/                # PostgreSQL access and RAG migrations
│   │   ├── guardrails/        # Planned policy checks and approval gates
│   │   ├── schemas/           # Planned request/response models
│   │   ├── services/          # RAG ingestion, retrieval, and generation
│   │   ├── tools/             # Deterministic finance tools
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

