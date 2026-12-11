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


def safe_fastapi_request_attributes(request, attributes: dict) -> dict:
    """Keep route and method only; endpoint values and validation inputs are excluded."""
    route = request.scope.get("route")
    route_template = getattr(route, "path", "unmatched")
    attributes = {
        "http.route": route_template,
        "http.request.method": request.method,
    }
    correlation_id = current_correlation_id()
    if correlation_id:
        attributes["correlation_id"] = correlation_id
    return attributes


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
        logfire.instrument_fastapi(
            app,
            capture_headers=False,
            request_attributes_mapper=safe_fastapi_request_attributes,
        )
        app.state._logfire_instrumented = True

    if not _PSYCOPG_INSTRUMENTED:
        logfire.instrument_psycopg()
        _PSYCOPG_INSTRUMENTED = True

    return bool(token)
