"""Shared asynchronous client for the local LiteLLM Proxy."""

from __future__ import annotations

import asyncio
from functools import lru_cache
from time import perf_counter
from typing import Any
from weakref import WeakKeyDictionary
from asyncio import AbstractEventLoop

import logfire
from openai import APIConnectionError, APIError, APIStatusError, APITimeoutError, AsyncOpenAI

from app.core.config import Settings, get_settings
from app.core.tracing import current_correlation_id
from app.guardrails.runtime import GuardrailInputError, screen_model_text
from app.guardrails.privacy import redact_sensitive

_EMPTY_RESPONSE_FALLBACK_MODEL = "gemini-fallback"
_SAFE_FINISH_REASONS = {"stop", "length", "tool_calls", "function_call", "content_filter"}
_SAFE_RESPONSE_CATEGORIES = {
    "text", "empty", "whitespace_only", "reasoning_only", "tool_calls_only",
    "invalid_content", "invalid_response", "malformed_text", "oversized_text",
    "structured_output", "missing_citations", "invalid_citations", "gateway_error",
    "timeout", "unavailable", "accepted",
}
_SAFE_FAILURE_CATEGORIES = {
    "configuration_error", "timeout", "connection_error", "provider_http_error",
    "provider_error", "gateway_error", "fallback_error", "truncated_response",
    "empty_response", "invalid_response", "invalid_content", "empty_explanation",
    "oversized_explanation", "structured_output", "malformed_structured_output",
    "missing_citations", "invalid_citations", "explanation_error",
}


class LLMGatewayError(RuntimeError):
    """A safe, non-sensitive LiteLLM request or configuration error."""


class LLMGateway:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        # Async HTTP clients must stay on the event loop that created them.
        # The synchronous Vendor Research entry point runs its bounded gateway
        # call in a worker loop, separate from FastAPI's main async loop.
        self._clients: WeakKeyDictionary[AbstractEventLoop, AsyncOpenAI] = WeakKeyDictionary()

    def _get_client(self) -> AsyncOpenAI:
        loop = asyncio.get_running_loop()
        client = self._clients.get(loop)
        if client is not None:
            return client

        master_key = self._settings.litellm_master_key
        if not master_key or not master_key.get_secret_value().strip():
            raise LLMGatewayError("LITELLM_MASTER_KEY is not configured")

        base_url = self._settings.litellm_proxy_url.strip().rstrip("/")
        if not base_url:
            raise LLMGatewayError("LITELLM_PROXY_URL is not configured")
        if not base_url.endswith("/v1"):
            base_url += "/v1"

        try:
            client = AsyncOpenAI(
                base_url=base_url,
                api_key=master_key.get_secret_value(),
                timeout=90.0,
                max_retries=0,
            )
        except (TypeError, ValueError):
            raise LLMGatewayError("LITELLM_PROXY_URL is invalid") from None
        self._clients[loop] = client
        return client

    async def complete_text(
        self,
        *,
        model: str,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
        max_tokens: int,
        json_mode: bool = False,
        reject_truncated: bool = False,
        agent_name: str = "unknown",
        diagnostics: dict[str, Any] | None = None,
    ) -> str:
        if diagnostics is not None:
            diagnostics.update(
                {
                    "agent_name": agent_name,
                    "model_alias": model,
                    "response_category": "gateway_error",
                    "finish_reason": "unknown",
                    "fallback_attempted": False,
                    "fallback_succeeded": False,
                    "failure_category": None,
                }
            )
        try:
            user_prompt = screen_model_text(user_prompt, max_chars=160000)
        except GuardrailInputError as exc:
            raise LLMGatewayError(str(exc)) from None
        params: dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            params["response_format"] = {"type": "json_object"}
        correlation_id = current_correlation_id()
        if correlation_id:
            params["extra_headers"] = {"X-Correlation-ID": correlation_id}

        with logfire.span(
            "llm.gateway",
            agent_name=agent_name,
            model_alias=model,
            correlation_id=correlation_id or "",
            fallback_status="unknown",
            fallback_attempted=False,
            fallback_succeeded=False,
        ) as span:
            started = perf_counter()
            try:
                raw_response = await self._get_client().chat.completions.with_raw_response.create(
                    **params
                )
                response = raw_response.parse()
            except LLMGatewayError:
                self._record_failure(span, started, "configuration_error", diagnostics)
                raise
            except APITimeoutError:
                self._record_failure(span, started, "timeout", diagnostics)
                raise LLMGatewayError("LiteLLM request timed out") from None
            except APIConnectionError:
                self._record_failure(span, started, "connection_error", diagnostics)
                raise LLMGatewayError("LiteLLM Proxy is unavailable") from None
            except APIStatusError as exc:
                fallback_status = self._fallback_status(getattr(exc.response, "headers", {}))
                span.set_attribute("fallback_status", fallback_status)
                span.set_attribute("fallback_attempted", fallback_status == "attempted")
                if diagnostics is not None:
                    diagnostics["fallback_attempted"] = fallback_status == "attempted"
                self._record_failure(span, started, "provider_http_error", diagnostics)
                raise LLMGatewayError(f"LiteLLM request failed (HTTP {exc.status_code})") from None
            except APIError:
                self._record_failure(span, started, "provider_error", diagnostics)
                raise LLMGatewayError("LiteLLM request failed") from None
            except Exception:
                self._record_failure(span, started, "gateway_error", diagnostics)
                raise LLMGatewayError("LiteLLM request failed") from None

            fallback_status = self._fallback_status(getattr(raw_response, "headers", {}))
            span.set_attribute("fallback_status", fallback_status)
            span.set_attribute("proxy_fallback_status", fallback_status)
            proxy_fallback_attempted = fallback_status == "attempted"
            span.set_attribute("fallback_attempted", proxy_fallback_attempted)
            if diagnostics is not None:
                diagnostics["fallback_attempted"] = proxy_fallback_attempted
            content, finish_reason, response_status, reasoning_tokens = self._response_details(response)
            self._record_response_metadata(
                span,
                finish_reason=finish_reason,
                response_status=response_status,
                reasoning_tokens=reasoning_tokens,
            )
            if diagnostics is not None:
                diagnostics["response_category"] = response_status
                diagnostics["finish_reason"] = finish_reason
                diagnostics["primary_response_category"] = response_status
                diagnostics["primary_finish_reason"] = finish_reason
            truncated = finish_reason == "length" and reject_truncated
            if content is not None and not truncated:
                return self._record_success(
                    span,
                    started,
                    content if json_mode else redact_sensitive(content).text,
                    diagnostics,
                    fallback_attempted=proxy_fallback_attempted,
                )

            can_attempt_fallback = (
                model != _EMPTY_RESPONSE_FALLBACK_MODEL and fallback_status != "attempted"
            )
            if can_attempt_fallback:
                span.set_attribute("fallback_status", "attempted")
                span.set_attribute("fallback_model_alias", _EMPTY_RESPONSE_FALLBACK_MODEL)
                span.set_attribute("fallback_attempted", True)
                if diagnostics is not None:
                    diagnostics["fallback_attempted"] = True
                    diagnostics["fallback_model_alias"] = _EMPTY_RESPONSE_FALLBACK_MODEL
                fallback_params = {**params, "model": _EMPTY_RESPONSE_FALLBACK_MODEL}
                try:
                    fallback_raw = await self._get_client().chat.completions.with_raw_response.create(
                        **fallback_params
                    )
                    fallback_response = fallback_raw.parse()
                except APIStatusError as exc:
                    span.set_attribute(
                        "fallback_proxy_status",
                        self._fallback_status(getattr(exc.response, "headers", {})),
                    )
                    self._record_failure(span, started, "fallback_error", diagnostics)
                    raise LLMGatewayError("Configured Gemini fallback failed") from None
                except Exception:
                    self._record_failure(span, started, "fallback_error", diagnostics)
                    raise LLMGatewayError("Configured Gemini fallback failed") from None

                span.set_attribute(
                    "fallback_proxy_status",
                    self._fallback_status(getattr(fallback_raw, "headers", {})),
                )
                fallback_content, fallback_finish, fallback_status_value, fallback_reasoning_tokens = (
                    self._response_details(fallback_response)
                )
                span.set_attribute("fallback_finish_reason", fallback_finish)
                span.set_attribute("fallback_response_status", fallback_status_value)
                span.set_attribute("response_category", fallback_status_value)
                if fallback_reasoning_tokens is not None:
                    span.set_attribute("fallback_reasoning_tokens", fallback_reasoning_tokens)
                if diagnostics is not None:
                    diagnostics["response_category"] = fallback_status_value
                    diagnostics["finish_reason"] = fallback_finish
                    diagnostics["fallback_response_category"] = fallback_status_value
                    diagnostics["fallback_finish_reason"] = fallback_finish
                fallback_truncated = fallback_finish == "length" and reject_truncated
                if fallback_content is not None and not fallback_truncated:
                    return self._record_success(
                        span, started, fallback_content if json_mode else redact_sensitive(fallback_content).text,
                        diagnostics, fallback_attempted=True
                    )
                finish_reason = fallback_finish
                response_status = fallback_status_value
                truncated = fallback_truncated

            if truncated:
                self._record_failure(span, started, "truncated_response", diagnostics)
                raise LLMGatewayError("LiteLLM response reached output token limit")
            category = "invalid_response" if response_status == "invalid_response" else "empty_response"
            self._record_failure(span, started, category, diagnostics)
            raise LLMGatewayError("LiteLLM returned no text")

    @classmethod
    def _response_details(cls, response: Any) -> tuple[str | None, str, str, int | None]:
        """Extract text and bounded diagnostics without retaining provider response content."""
        try:
            choice = response.choices[0]
            message = choice.message
        except (AttributeError, IndexError, TypeError):
            return None, "unknown", "invalid_response", None

        raw_finish_reason = getattr(choice, "finish_reason", None)
        finish_reason = (
            raw_finish_reason
            if isinstance(raw_finish_reason, str) and raw_finish_reason in _SAFE_FINISH_REASONS
            else "unknown"
        )
        content = getattr(message, "content", None)
        tool_calls = getattr(message, "tool_calls", None)
        reasoning_present = any(
            bool(getattr(message, field, None))
            for field in ("reasoning", "reasoning_content")
        )
        reasoning_tokens = cls._reasoning_token_count(response)

        if isinstance(content, str) and content.strip():
            return content.strip(), finish_reason, "text", reasoning_tokens
        if isinstance(content, str):
            status = "whitespace_only" if content else "empty"
        elif tool_calls:
            status = "tool_calls_only"
        elif reasoning_present:
            status = "reasoning_only"
        elif content is None:
            status = "empty"
        else:
            status = "invalid_content"
        return None, finish_reason, status, reasoning_tokens

    @staticmethod
    def _reasoning_token_count(response: Any) -> int | None:
        usage = getattr(response, "usage", None)
        details = getattr(usage, "completion_tokens_details", None)
        value = getattr(details, "reasoning_tokens", None)
        if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
            return value
        return None

    @staticmethod
    def _record_response_metadata(
        span: Any,
        *,
        finish_reason: str,
        response_status: str,
        reasoning_tokens: int | None,
    ) -> None:
        span.set_attribute("finish_reason", finish_reason)
        span.set_attribute("response_status", response_status)
        span.set_attribute("response_category", response_status)
        if reasoning_tokens is not None:
            span.set_attribute("reasoning_tokens", reasoning_tokens)

    @staticmethod
    def _record_success(
        span: Any,
        started: float,
        content: str,
        diagnostics: dict[str, Any] | None = None,
        *,
        fallback_attempted: bool = False,
    ) -> str:
        span.set_attribute("outcome", "success")
        span.set_attribute("response_category", "text")
        span.set_attribute("fallback_succeeded", fallback_attempted)
        span.set_attribute("duration_ms", round((perf_counter() - started) * 1000, 2))
        if diagnostics is not None:
            diagnostics["response_category"] = "text"
            diagnostics["fallback_succeeded"] = fallback_attempted
            diagnostics["failure_category"] = None
        return content

    @staticmethod
    def _fallback_status(headers: Any) -> str:
        """Use only LiteLLM's explicit attempted-fallbacks response header."""
        value = headers.get("x-litellm-attempted-fallbacks")
        if value is None:
            return "unknown"
        try:
            attempts = int(value)
        except (TypeError, ValueError):
            return "unknown"
        return "attempted" if attempts > 0 else "not_attempted"

    @staticmethod
    def _record_failure(
        span: Any,
        started: float,
        error_category: str,
        diagnostics: dict[str, Any] | None = None,
    ) -> None:
        span.set_attribute("outcome", "failure")
        span.set_attribute("error_category", error_category)
        span.set_attribute("failure_category", error_category)
        if error_category in {
            "configuration_error",
            "timeout",
            "connection_error",
            "provider_http_error",
            "provider_error",
            "gateway_error",
            "fallback_error",
        }:
            span.set_attribute("response_category", "gateway_error")
        span.set_attribute("fallback_succeeded", False)
        span.set_attribute("duration_ms", round((perf_counter() - started) * 1000, 2))
        if diagnostics is not None:
            diagnostics["failure_category"] = error_category
            diagnostics["fallback_succeeded"] = False


def record_explanation_diagnostics(
    span: Any,
    diagnostics: dict[str, Any],
    *,
    response_category: str,
    failure_category: str | None = None,
) -> None:
    """Copy only allowlisted generation metadata to an agent-level span."""
    span.set_attribute(
        "response_category",
        response_category if response_category in _SAFE_RESPONSE_CATEGORIES else "unavailable",
    )
    for key in (
        "finish_reason",
        "primary_finish_reason",
        "fallback_finish_reason",
        "primary_response_category",
        "fallback_response_category",
        "fallback_attempted",
        "fallback_succeeded",
    ):
        value = diagnostics.get(key)
        if key in {"finish_reason", "primary_finish_reason", "fallback_finish_reason"}:
            value = value if value in _SAFE_FINISH_REASONS or value == "unknown" else "unknown"
        elif key in {"primary_response_category", "fallback_response_category"}:
            value = value if value in _SAFE_RESPONSE_CATEGORIES else "unavailable"
        elif not isinstance(value, bool):
            value = False
        if value is not None:
            span.set_attribute(key, value)
    failure = failure_category or diagnostics.get("failure_category")
    if isinstance(failure, str) and failure in _SAFE_FAILURE_CATEGORIES:
        span.set_attribute("failure_category", failure)
    fallback_model = diagnostics.get("fallback_model_alias")
    if fallback_model == _EMPTY_RESPONSE_FALLBACK_MODEL:
        span.set_attribute("fallback_model_alias", fallback_model)
    retry_count = diagnostics.get("citation_retry_count")
    if isinstance(retry_count, int) and not isinstance(retry_count, bool) and 0 <= retry_count <= 1:
        span.set_attribute("citation_retry_count", retry_count)
    span.set_attribute(
        "outcome",
        "success" if response_category == "accepted" and failure is None else "unavailable",
    )

    async def aclose(self) -> None:
        loop = asyncio.get_running_loop()
        client = self._clients.pop(loop, None)
        if client is not None:
            await client.close()


@lru_cache(maxsize=1)
def get_llm_gateway() -> LLMGateway:
    """Return the process-wide gateway client, created lazily on first use."""
    return LLMGateway(get_settings())


async def close_llm_gateway() -> None:
    if get_llm_gateway.cache_info().currsize:
        await get_llm_gateway().aclose()
    get_llm_gateway.cache_clear()
