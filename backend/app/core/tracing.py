"""Privacy-safe request context and trace payload summaries."""

from __future__ import annotations

from contextlib import contextmanager
from contextvars import ContextVar
from functools import lru_cache, wraps
import inspect
from typing import Any, Iterator
from uuid import uuid4

from langsmith import Client, traceable as _langsmith_traceable
from langsmith.run_helpers import tracing_context
from pydantic import BaseModel

from app.core.config import Settings, get_settings

correlation_id_context: ContextVar[str | None] = ContextVar("correlation_id", default=None)
agent_name_context: ContextVar[str | None] = ContextVar("agent_name", default=None)

_COUNT_FIELDS = (
    "quotes",
    "vendors",
    "vendor_records",
    "previous_orders",
    "findings",
    "policy_sources",
    "contract_sources",
    "specifications",
    "warnings",
    "agent_errors",
)
_PRESENCE_FIELDS = (
    "request_text",
    "budget",
    "policy_question",
    "contract_question",
    "request_details",
)


def current_correlation_id() -> str | None:
    return correlation_id_context.get()


def traceable(*args: Any, **kwargs: Any) -> Any:
    """Create an app trace only inside correlated requests, with safe payload processors."""
    bare_func = args[0] if len(args) == 1 and callable(args[0]) and not kwargs else None
    trace_args = () if bare_func is not None else args
    kwargs.pop("extra", None)
    kwargs["metadata"] = {}
    kwargs["process_inputs"] = trace_inputs
    kwargs["process_outputs"] = trace_outputs
    kwargs["exceptions_to_handle"] = (Exception,)

    def decorate(func: Any) -> Any:
        traced_func = _langsmith_traceable(*trace_args, **kwargs)(func)
        if inspect.iscoroutinefunction(func):

            @wraps(func)
            async def invoke(*call_args: Any, langsmith_extra: Any = None, **call_kwargs: Any) -> Any:
                correlation_id = correlation_id_context.get()
                if not correlation_id:
                    return await func(*call_args, **call_kwargs)
                extra = _safe_trace_extra(correlation_id)
                return await traced_func(*call_args, langsmith_extra=extra, **call_kwargs)

        else:

            @wraps(func)
            def invoke(*call_args: Any, langsmith_extra: Any = None, **call_kwargs: Any) -> Any:
                correlation_id = correlation_id_context.get()
                if not correlation_id:
                    return func(*call_args, **call_kwargs)
                extra = _safe_trace_extra(correlation_id)
                return traced_func(*call_args, langsmith_extra=extra, **call_kwargs)

        return invoke

    if bare_func is not None:
        return decorate(bare_func)
    return decorate


def _safe_trace_extra(correlation_id: str) -> dict[str, Any]:
    """Build per-run metadata only from app-owned correlation context."""
    metadata: dict[str, str] = {"correlation_id": correlation_id}
    agent_name = agent_name_context.get()
    if agent_name:
        metadata["agent_name"] = agent_name
    return {"metadata": metadata}


def trace_inputs(inputs: dict[str, Any]) -> dict[str, Any]:
    """Return a shallow, allowlisted summary; never serialize nested request values."""
    safe: dict[str, Any] = {"outcome": "started"}
    agent_name = agent_name_context.get()
    correlation_id = correlation_id_context.get()
    if agent_name:
        safe["agent_name"] = agent_name
    if correlation_id:
        safe["correlation_id"] = correlation_id

    request = inputs.get("request")
    if isinstance(request, BaseModel):
        safe["input_type"] = type(request).__name__
        counts = {
            field: len(value)
            for field in _COUNT_FIELDS
            if isinstance((value := getattr(request, field, None)), (list, tuple))
        }
        if counts:
            safe["counts"] = counts
        presence = {
            f"{field}_present": getattr(request, field, None) is not None
            for field in _PRESENCE_FIELDS
            if hasattr(request, field)
        }
        if presence:
            safe["presence"] = presence
    elif "request_text" in inputs:
        safe["input_type"] = "request_text"
        safe["request_text_present"] = bool(inputs["request_text"])
    return safe


def trace_outputs(outputs: dict[str, Any]) -> dict[str, Any]:
    """Reduce traced results to type, counts, and explanation presence only."""
    value: Any = outputs.get("output") if isinstance(outputs, dict) else None
    if isinstance(outputs, BaseModel):
        value = outputs
    safe: dict[str, Any] = {"outcome": "success"}
    if isinstance(value, BaseModel):
        safe["output_type"] = type(value).__name__
        counts = {
            field: len(items)
            for field in _COUNT_FIELDS
            if isinstance((items := getattr(value, field, None)), (list, tuple))
        }
        if counts:
            safe["counts"] = counts
        if hasattr(value, "explanation"):
            safe["explanation_generated"] = bool(getattr(value, "explanation"))
    elif value is not None:
        safe["output_type"] = type(value).__name__
    return safe


class CorrelationIdMiddleware:
    """ASGI correlation wrapper that emits only a random ID and safe request metadata."""

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        correlation_id = uuid4().hex
        token = correlation_id_context.set(correlation_id)
        status_code: int | None = None

        async def safe_send(message: dict[str, Any]) -> None:
            if message.get("type") == "http.response.start":
                headers = list(message.get("headers", []))
                headers = [(key, value) for key, value in headers if key.lower() != b"x-correlation-id"]
                headers.append((b"x-correlation-id", correlation_id.encode("ascii")))
                message = {**message, "headers": headers}
            await send(message)

        try:
            await self.app(scope, receive, safe_send)
        finally:
            correlation_id_context.reset(token)


def _safe_error_category(exc: Exception) -> str:
    """Map exceptions to a bounded category without recording their messages."""
    name = type(exc).__name__
    if name in {"TimeoutError", "APITimeoutError"}:
        return "timeout"
    if name in {"HTTPException", "RequestValidationError", "ValidationError"}:
        return "request_error"
    if name in {"SQLAlchemyError", "OperationalError", "DatabaseError"}:
        return "database_error"
    if name in {"LLMGatewayError", "GenerationProviderError"}:
        return "model_gateway_error"
    return "internal_error"


safe_error_category = _safe_error_category


@lru_cache(maxsize=1)
def _get_client(api_url: str, api_key: str) -> Client:
    if not api_key:
        raise RuntimeError("LangSmith client requested while tracing is not configured")
    return Client(api_url=api_url, api_key=api_key)


@contextmanager
def langsmith_trace_context(settings: Settings, *tags: str) -> Iterator[None]:
    agent_name = tags[tags.index("agent") + 1] if "agent" in tags and tags.index("agent") + 1 < len(tags) else None
    agent_token = agent_name_context.set(agent_name)
    try:
        if not settings.langsmith_tracing:
            with tracing_context(enabled=False):
                yield
            return

        api_key = settings.langsmith_api_key
        if not api_key:
            raise RuntimeError("LangSmith tracing is enabled without an API key")

        metadata = {"agent_name": agent_name} if agent_name else {}
        correlation_id = correlation_id_context.get()
        if correlation_id:
            metadata["correlation_id"] = correlation_id
        with tracing_context(
            enabled=True,
            client=_get_client(settings.langsmith_endpoint, api_key.get_secret_value()),
            project_name=settings.langsmith_project,
            tags=list(tags),
            metadata=metadata,
        ):
            yield
    finally:
        agent_name_context.reset(agent_token)


__all__ = [
    "agent_name_context",
    "correlation_id_context",
    "current_correlation_id",
    "langsmith_trace_context",
    "safe_error_category",
    "trace_inputs",
    "trace_outputs",
    "traceable",
]
