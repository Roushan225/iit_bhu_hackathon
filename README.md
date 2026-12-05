# ProcurePilot

ProcurePilot is a procurement workflow prototype for managing purchase requests, vendors, quotations, inventory, approvals, finance, and compliance. The repository currently contains a React + Vite frontend and an initial FastAPI backend scaffold.

## Current status

- The frontend is the main working application and uses local/demo data for most screens.
- The backend currently exposes `GET /health`; procurement and agent API routes are not implemented yet.
- Frontend service modules contain API calls, but those calls are not yet backed by matching backend routes. The demo UI does not require the backend to run.
- PostgreSQL with pgvector is the selected database stack. A local database service is scaffolded, but the backend does not connect to it yet.
- Agent orchestration, guardrails, evaluations, and synthetic fixtures are planned structure; they are not implemented yet.

## Requirements

- Node.js 18 or newer and npm
- Python 3.11 or newer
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
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On Windows PowerShell, activate the environment with:

```powershell
.venv\Scripts\Activate.ps1
```

Check the scaffold with:

- Health endpoint: <http://localhost:8000/health>
- Interactive API docs: <http://localhost:8000/docs>

To stop either development server, press `Ctrl+C` in its terminal. To leave the Python environment, run `deactivate`.

## Shared cloud database for the team

For team development and the presentation deployment, use one managed PostgreSQL project with pgvector (for example, Supabase). Teammates do not need to install PostgreSQL or Docker to use this shared database.

1. Create one Supabase project for the team.
2. In the Supabase Dashboard, enable the `vector` extension under **Database → Extensions**.
3. Open **Connect** in the project dashboard and copy a PostgreSQL connection string. Choose the connection mode recommended for your backend host; use the session pooler if that host requires IPv4 and the direct connection is unreachable.
4. Put the connection string in `DATABASE_URL` in `backend/.env` for local backend development, and in the backend host's secret/environment settings for deployment.

Keep `DATABASE_URL` on the backend only. Do not put it in frontend variables or commit it to Git. Everyone then uses the same cloud database; changes are shared with the team. The current FastAPI app does not connect to it yet.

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
│   │   ├── agents/            # Planned procurement agents
│   │   ├── api/               # Planned HTTP routes
│   │   ├── core/              # Planned settings and shared configuration
│   │   ├── db/                # pgvector initialization; app access is pending
│   │   ├── guardrails/        # Planned policy checks and approval gates
│   │   ├── schemas/           # Planned request/response models
│   │   ├── services/          # Planned procurement business logic
│   │   ├── tools/             # Planned agent tools
│   │   └── main.py            # FastAPI app and health endpoint
│   ├── tests/
│   ├── .env.example           # Configuration template; not loaded yet
│   └── requirements.txt
├── docs/                      # Project and architecture notes
├── evals/                     # Planned agent evaluations
├── fixtures/                  # Planned synthetic demo data
├── docker-compose.yml         # Local PostgreSQL + pgvector service
└── .gitignore
```

## Configuration and API wiring

The frontend API client uses `VITE_API_BASE_URL` when set; otherwise it uses `/api`. Vite currently proxies `/api` to `http://localhost:5000`. The FastAPI scaffold runs on port `8000` and currently has no `/api` routes, so the service wrappers will not work end to end yet. Continue using the existing demo data until the matching backend routes and proxy configuration are added.

`backend/.env.example` provides local PostgreSQL settings for Docker Compose. For cloud development, replace `DATABASE_URL` in your untracked `backend/.env` with the team's managed database connection string. The current API does not yet load this URL or connect to the database. Do not put real credentials in source control; local `.env` files are ignored by Git.

## Development notes

- Keep sample procurement records synthetic; do not commit real vendor or financial data to `fixtures/`.
- Require policy checks and a human approval step before an agent can make a consequential purchasing decision.
- Add tests alongside backend routes and agent workflows as those features are implemented.

