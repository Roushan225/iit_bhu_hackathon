from contextlib import contextmanager
from functools import lru_cache
from typing import Any, Iterator

from langsmith import Client, traceable
from langsmith.run_helpers import tracing_context
from pydantic import BaseModel

from app.core.config import Settings, get_settings


def trace_inputs(inputs: dict[str, Any]) -> dict[str, Any]:
    """Serialize agent requests while keeping runtime settings and secrets out of traces."""
    return {
        key: value.model_dump(mode="json") if isinstance(value, BaseModel) else value
        for key, value in inputs.items()
        if key != "settings"
    }


@lru_cache(maxsize=1)
def _get_client(api_url: str, api_key: str) -> Client:
    if not api_key:
        raise RuntimeError("LangSmith client requested while tracing is not configured")
    return Client(api_url=api_url, api_key=api_key)


@contextmanager
def langsmith_trace_context(settings: Settings, *tags: str) -> Iterator[None]:
    if not settings.langsmith_tracing:
        with tracing_context(enabled=False):
            yield
        return

    api_key = settings.langsmith_api_key
    if not api_key:
        raise RuntimeError("LangSmith tracing is enabled without an API key")

    with tracing_context(
        enabled=True,
        client=_get_client(settings.langsmith_endpoint, api_key.get_secret_value()),
        project_name=settings.langsmith_project,
        tags=list(tags),
    ):
        yield


__all__ = ["langsmith_trace_context", "trace_inputs", "traceable"]
