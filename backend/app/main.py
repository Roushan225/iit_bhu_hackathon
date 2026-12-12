from contextlib import asynccontextmanager
import os

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.core.observability import configure_logfire
from app.core.tracing import CorrelationIdMiddleware

# Initialize Pydantic hooks before importing modules that define request schemas.
configure_logfire()

PRODUCTION_FRONTEND_ORIGINS = ("https://iit-bhu-hackathon.vercel.app",)
allowed_origins = list(
    dict.fromkeys(
        [
            *(
                origin.strip().rstrip("/")
                for origin in get_settings().cors_origins.split(",")
                if origin.strip().rstrip("/")
            ),
            *PRODUCTION_FRONTEND_ORIGINS,
        ]
    )
)


class _CorsFastAPI(FastAPI):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._cors_options = {
            "allow_origins": allowed_origins,
            "allow_origin_regex": r"^https?://(localhost|127\.0\.0\.1):\d+$",
            "allow_credentials": False,
            "allow_methods": ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            "allow_headers": ["Authorization", "Content-Type", "Accept", "Idempotency-Key"],
        }

    def build_middleware_stack(self):
        # Keep CORS outside Starlette's error middleware so unhandled 500s retain CORS headers.
        return CORSMiddleware(super().build_middleware_stack(), **self._cors_options)

from app.api.routes.auth import router as auth_router
from app.api.routes.compliance import router as compliance_router
from app.api.routes.application_data import router as application_data_router
from app.api.routes.finance import router as finance_router
from app.api.routes.procurement import router as procurement_router
from app.api.routes.rag import router as rag_router
from app.api.routes.vendor_research import router as vendor_research_router
from app.api.routes.voice import router as voice_router
from app.db.session import get_engine
from app.services.llm_gateway import close_llm_gateway
from app.voice.manager import (
    should_autostart_voice_worker,
    start_embedded_voice_worker,
    stop_embedded_voice_worker,
)

@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if not os.getenv("RENDER") and should_autostart_voice_worker(settings):
        start_embedded_voice_worker(settings)
    try:
        yield
    finally:
        stop_embedded_voice_worker()
        await close_llm_gateway()


app = _CorsFastAPI(title="ProcurePilot API", version="0.1.0", lifespan=lifespan)
configure_logfire(app=app)
app.add_middleware(CorrelationIdMiddleware)
app.include_router(auth_router)
app.include_router(rag_router)
app.include_router(application_data_router)
app.include_router(finance_router)
app.include_router(compliance_router)
app.include_router(vendor_research_router)
app.include_router(procurement_router)
app.include_router(voice_router)


@app.exception_handler(RequestValidationError)
async def safe_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Keep invalid request bodies and validator messages out of API errors."""
    return JSONResponse(status_code=422, content={
        "detail": [
            {"loc": list(error["loc"][:1]), "msg": "Invalid request field", "type": error["type"]}
            for error in exc.errors()
        ],
    })


@app.api_route("/", methods=["GET", "HEAD"], tags=["system"])
@app.api_route("/ping", methods=["GET", "HEAD"], tags=["system"])
@app.api_route("/health", methods=["GET", "HEAD"], tags=["system"])
@app.api_route("/api/ping", methods=["GET", "HEAD"], tags=["system"])
@app.api_route("/api/health", methods=["GET", "HEAD"], tags=["system"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/db", tags=["system"])
def database_health_check() -> dict[str, str]:
    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    return {"status": "ok"}


@app.get("/health/vector", tags=["system"])
def vector_health_check() -> dict[str, str]:
    try:
        with get_engine().begin() as connection:
            extension_version = connection.execute(
                text("SELECT extversion FROM pg_extension WHERE extname = 'vector'")
            ).scalar_one_or_none()
            if not extension_version:
                raise HTTPException(
                    status_code=503,
                    detail="pgvector is not enabled; enable the vector extension in Supabase",
                )

            connection.execute(
                text(
                    "CREATE TEMP TABLE vector_health_check "
                    "(id integer PRIMARY KEY, embedding extensions.vector(3)) ON COMMIT DROP"
                )
            )
            connection.execute(
                text(
                    "INSERT INTO vector_health_check (id, embedding) "
                    "VALUES (1, '[1,0,0]'), (2, '[0,1,0]')"
                )
            )
            nearest_id = connection.execute(
                text(
                    "SELECT id FROM vector_health_check "
                    "ORDER BY embedding <=> '[0.9,0.1,0]'::extensions.vector LIMIT 1"
                )
            ).scalar_one()
            if nearest_id != 1:
                raise RuntimeError("pgvector returned an unexpected nearest neighbor")
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="pgvector check failed") from exc

    return {"status": "ok", "extension": "enabled", "vector_search": "ok"}

