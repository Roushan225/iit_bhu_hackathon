"""Pydantic Logfire configuration and instrumentation helpers."""
from __future__ import annotations

import logfire
from fastapi import FastAPI
from sqlalchemy.engine import Engine

from app.core.config import get_settings
from app.core.tracing import current_correlation_id

_CONFIGURED = False
_PSYCOPG_INSTRUMENTED = False
_LOGFIRE_EXTRA_SCRUB_PATTERNS = [
    r"(?:^|[._-])(?:input|request_text|user_prompt|system_prompt|completion|excerpt|chunk_text|vendor(?:_name)?|quotes?|budget|human_approval|purchase_request_id|request_id)(?:$|[._-])",
    r"^(?:db\.statement|http\.(?:url|target)|url\.(?:full|path|query))$",
]


def safe_starlette_request_hook(span, scope: dict) -> None:
    """Add a correlation ID without recording request contents or headers."""
    correlation_id = current_correlation_id()
    if correlation_id and span is not None:
        span.set_attribute("correlation_id", correlation_id)


def configure_logfire(*, app: FastAPI | None = None, engine: Engine | None = None) -> bool:
    """Configure Logfire and attach HTTP, psycopg, and Pydantic hooks."""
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
            inspect_arguments=False,
            add_baggage_to_attributes=False,
            scrubbing=logfire.ScrubbingOptions(
                extra_patterns=_LOGFIRE_EXTRA_SCRUB_PATTERNS
            ),
        )
        # Metrics retain validation health without exporting rejected input values.
        logfire.instrument_pydantic(record="metrics")
        _CONFIGURED = True

    if app is not None and not getattr(app.state, "_logfire_instrumented", False):
        # FastAPI instrumentation patches dependency resolution and can receive a
        # None request during lifespan startup. Starlette traces HTTP requests
        # without patching FastAPI's dependency resolver.
        logfire.instrument_starlette(
            app,
            capture_headers=False,
            server_request_hook=safe_starlette_request_hook,
        )
        app.state._logfire_instrumented = True

    if not _PSYCOPG_INSTRUMENTED:
        logfire.instrument_psycopg()
        _PSYCOPG_INSTRUMENTED = True

    return bool(token)
