"""Pydantic Logfire configuration and instrumentation helpers."""
from __future__ import annotations

import logfire
from fastapi import FastAPI
from sqlalchemy.engine import Engine

from app.core.config import get_settings

_CONFIGURED = False
_PSYCOPG_INSTRUMENTED = False


def configure_logfire(*, app: FastAPI | None = None, engine: Engine | None = None) -> bool:
    """Configure Pydantic Logfire once and attach FastAPI, psycopg, and Pydantic hooks."""
    global _CONFIGURED, _PSYCOPG_INSTRUMENTED
    settings = get_settings()
    token = settings.logfire_token.get_secret_value().strip() if settings.logfire_token else None

    if not _CONFIGURED:
        logfire.configure(
            token=token or None,
            send_to_logfire="if-token-present",
            service_name=settings.logfire_service_name,
            environment=settings.logfire_environment,
            console=False,
        )
        logfire.instrument_pydantic(record="failure")
        _CONFIGURED = True

    if app is not None and not getattr(app.state, "_logfire_instrumented", False):
        logfire.instrument_fastapi(app)
        app.state._logfire_instrumented = True

    if not _PSYCOPG_INSTRUMENTED:
        logfire.instrument_psycopg()
        _PSYCOPG_INSTRUMENTED = True

    return bool(token)
