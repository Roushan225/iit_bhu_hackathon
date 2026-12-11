import unittest
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
from openai import APIError
from pydantic import SecretStr

from app.core.config import Settings
from app.services.llm_gateway import LLMGateway, LLMGatewayError


class LLMGatewayTests(unittest.IsolatedAsyncioTestCase):
    @staticmethod
    def raw_response(content, *, finish_reason="stop", headers=None, **message_fields):
        message = SimpleNamespace(content=content, **message_fields)
        response = SimpleNamespace(
            choices=[SimpleNamespace(finish_reason=finish_reason, message=message)]
        )
        return SimpleNamespace(headers=headers or {}, parse=lambda: response)

    def fake_span(self, spans):
        class Span:
            def __init__(self, attributes):
                self.attributes = attributes

            def set_attribute(self, key, value):
                self.attributes[key] = value

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        @contextmanager
        def span(name, **attributes):
            record = {"name": name, **attributes}
            spans.append(record)
            yield Span(record)

        return span

    async def test_sends_chat_completion_to_proxy_alias(self) -> None:
        response = SimpleNamespace(
            choices=[SimpleNamespace(finish_reason="stop", message=SimpleNamespace(content="  result  "))]
        )
        raw_response = SimpleNamespace(headers={}, parse=lambda: response)
        spans = []
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span(spans)),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                return_value=raw_response
            )
            gateway = LLMGateway(
                Settings(
                    litellm_proxy_url="http://127.0.0.1:4000",
                    litellm_master_key=SecretStr("unit-test-key"),
                )
            )
            result = await gateway.complete_text(
                model="gpt-oss-20b",
                system_prompt="system",
                user_prompt="user",
                temperature=0,
                max_tokens=128,
                json_mode=True,
                agent_name="finance",
            )

        self.assertEqual(result, "result")
        client_factory.assert_called_once()
        self.assertEqual(client_factory.call_args.kwargs["base_url"], "http://127.0.0.1:4000/v1")
        client_factory.return_value.chat.completions.with_raw_response.create.assert_awaited_once_with(
            model="gpt-oss-20b",
            messages=[
                {"role": "system", "content": "system"},
                {"role": "user", "content": "user"},
            ],
            temperature=0,
            max_tokens=128,
            response_format={"type": "json_object"},
        )
        self.assertEqual(spans[0]["agent_name"], "finance")
        self.assertEqual(spans[0]["model_alias"], "gpt-oss-20b")
        self.assertEqual(spans[0]["fallback_status"], "unknown")
        self.assertEqual(spans[0]["outcome"], "success")
        self.assertEqual(spans[0]["finish_reason"], "stop")
        self.assertEqual(spans[0]["response_status"], "text")

    async def test_gateway_span_is_redacted_correlated_and_uses_explicit_fallback_header(self) -> None:
        response = SimpleNamespace(
            choices=[SimpleNamespace(finish_reason="stop", message=SimpleNamespace(content="private completion"))]
        )
        raw_response = SimpleNamespace(headers={"x-litellm-attempted-fallbacks": "1"}, parse=lambda: response)
        spans = []
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span(spans)),
            patch("app.services.llm_gateway.current_correlation_id", return_value="random-correlation-id"),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                return_value=raw_response
            )
            gateway = LLMGateway(Settings(litellm_master_key=SecretStr("unit-test-secret")))
            result = await gateway.complete_text(
                model="gpt-oss-120b",
                agent_name="compliance",
                system_prompt="private system prompt",
                user_prompt="private procurement evidence",
                temperature=0,
                max_tokens=1200,
            )

        self.assertEqual(result, "private completion")
        call = client_factory.return_value.chat.completions.with_raw_response.create.await_args.kwargs
        self.assertEqual(call["extra_headers"], {"X-Correlation-ID": "random-correlation-id"})
        self.assertEqual(spans[0]["agent_name"], "compliance")
        self.assertEqual(spans[0]["model_alias"], "gpt-oss-120b")
        self.assertEqual(spans[0]["correlation_id"], "random-correlation-id")
        self.assertEqual(spans[0]["fallback_status"], "attempted")
        self.assertEqual(spans[0]["outcome"], "success")
        self.assertIn("duration_ms", spans[0])
        self.assertNotIn("private system prompt", repr(spans))
        self.assertNotIn("private procurement evidence", repr(spans))
        self.assertNotIn("private completion", repr(spans))
        self.assertNotIn("unit-test-secret", repr(spans))

    async def test_fallback_status_is_unknown_without_explicit_header(self) -> None:
        self.assertEqual(LLMGateway._fallback_status({}), "unknown")
        self.assertEqual(
            LLMGateway._fallback_status({"x-litellm-attempted-fallbacks": "invalid"}),
            "unknown",
        )
        self.assertEqual(
            LLMGateway._fallback_status({"x-litellm-attempted-fallbacks": "0"}),
            "not_attempted",
        )

    async def test_rejects_truncated_completion_when_requested(self) -> None:
        response = self.raw_response("partial", finish_reason="length")
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span([])),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=[response, response]
            )
            gateway = LLMGateway(
                Settings(litellm_master_key=SecretStr("unit-test-key"))
            )
            with self.assertRaisesRegex(LLMGatewayError, "output token limit"):
                await gateway.complete_text(
                    model="gpt-oss-20b",
                    system_prompt="system",
                    user_prompt="user",
                    temperature=0,
                    max_tokens=1200,
                    reject_truncated=True,
                )
        self.assertEqual(
            client_factory.return_value.chat.completions.with_raw_response.create.await_count,
            2,
        )

    async def test_empty_http_200_uses_one_configured_gemini_fallback(self) -> None:
        spans = []
        diagnostics = {}
        primary = self.raw_response(None, finish_reason="stop")
        fallback = self.raw_response("Gemini explanation")
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span(spans)),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=[primary, fallback]
            )
            gateway = LLMGateway(Settings(litellm_master_key=SecretStr("unit-test-key")))
            result = await gateway.complete_text(
                model="gpt-oss-20b",
                system_prompt="private system prompt",
                user_prompt="private synthetic prompt",
                temperature=0,
                max_tokens=1200,
                reject_truncated=True,
                diagnostics=diagnostics,
            )

        self.assertEqual(result, "Gemini explanation")
        call = client_factory.return_value.chat.completions.with_raw_response.create
        self.assertEqual(call.await_count, 2)
        self.assertEqual(call.await_args_list[0].kwargs["model"], "gpt-oss-20b")
        self.assertEqual(call.await_args_list[1].kwargs["model"], "gemini-fallback")
        self.assertEqual(spans[0]["response_status"], "empty")
        self.assertEqual(spans[0]["fallback_status"], "attempted")
        self.assertEqual(spans[0]["fallback_model_alias"], "gemini-fallback")
        self.assertEqual(spans[0]["fallback_finish_reason"], "stop")
        self.assertTrue(spans[0]["fallback_attempted"])
        self.assertTrue(spans[0]["fallback_succeeded"])
        self.assertEqual(diagnostics["primary_response_category"], "empty")
        self.assertEqual(diagnostics["response_category"], "text")
        self.assertEqual(diagnostics["finish_reason"], "stop")
        self.assertTrue(diagnostics["fallback_attempted"])
        self.assertTrue(diagnostics["fallback_succeeded"])
        self.assertIsNone(diagnostics["failure_category"])
        self.assertNotIn("private system prompt", repr(spans))
        self.assertNotIn("private synthetic prompt", repr(spans))
        self.assertNotIn("Gemini explanation", repr(spans))

    async def test_whitespace_only_content_uses_fallback(self) -> None:
        primary = self.raw_response(" \t\n")
        fallback = self.raw_response("Recovered text")
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span([])),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=[primary, fallback]
            )
            result = await LLMGateway(
                Settings(litellm_master_key=SecretStr("unit-test-key"))
            ).complete_text(
                model="gpt-oss-120b",
                system_prompt="system",
                user_prompt="user",
                temperature=0,
                max_tokens=1200,
            )
        self.assertEqual(result, "Recovered text")
        self.assertEqual(
            client_factory.return_value.chat.completions.with_raw_response.create.await_count,
            2,
        )

    async def test_length_truncated_primary_is_replaced_by_complete_fallback(self) -> None:
        primary = self.raw_response("incomplete text", finish_reason="length")
        fallback = self.raw_response("Complete text", finish_reason="stop")
        spans = []
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span(spans)),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=[primary, fallback]
            )
            result = await LLMGateway(
                Settings(litellm_master_key=SecretStr("unit-test-key"))
            ).complete_text(
                model="gpt-oss-20b",
                system_prompt="system",
                user_prompt="user",
                temperature=0,
                max_tokens=1200,
                reject_truncated=True,
            )
        self.assertEqual(result, "Complete text")
        self.assertEqual(spans[0]["finish_reason"], "length")
        self.assertEqual(spans[0]["fallback_finish_reason"], "stop")

    async def test_empty_fallback_stops_after_one_attempt(self) -> None:
        empty = self.raw_response(None)
        spans = []
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span(spans)),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=[empty, empty]
            )
            with self.assertRaisesRegex(LLMGatewayError, "returned no text"):
                await LLMGateway(
                    Settings(litellm_master_key=SecretStr("unit-test-key"))
                ).complete_text(
                    model="gpt-oss-20b",
                    system_prompt="system",
                    user_prompt="user",
                    temperature=0,
                    max_tokens=1200,
                )
        self.assertEqual(
            client_factory.return_value.chat.completions.with_raw_response.create.await_count,
            2,
        )
        self.assertEqual(spans[0]["outcome"], "failure")
        self.assertEqual(spans[0]["error_category"], "empty_response")

    async def test_provider_error_is_safe_and_does_not_retry_application_fallback(self) -> None:
        spans = []
        diagnostics = {}
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span(spans)),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=APIError(
                    "private provider detail",
                    request=httpx.Request("GET", "http://localhost/v1/chat/completions"),
                    body=None,
                )
            )
            with self.assertRaisesRegex(LLMGatewayError, "request failed"):
                await LLMGateway(
                    Settings(litellm_master_key=SecretStr("unit-test-key"))
                ).complete_text(
                    model="gpt-oss-20b",
                    system_prompt="private prompt",
                    user_prompt="private input",
                    temperature=0,
                    max_tokens=128,
                    diagnostics=diagnostics,
                )
        self.assertEqual(
            client_factory.return_value.chat.completions.with_raw_response.create.await_count,
            1,
        )
        self.assertEqual(spans[0]["error_category"], "provider_error")
        self.assertEqual(spans[0]["failure_category"], "provider_error")
        self.assertEqual(diagnostics["failure_category"], "provider_error")
        self.assertNotIn("private provider detail", repr(spans))
        self.assertNotIn("private prompt", repr(spans))
        self.assertNotIn("private input", repr(spans))

    async def test_empty_completion_is_reported_as_safe_gateway_error(self) -> None:
        response = self.raw_response("  ")
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span([])),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                side_effect=[response, response]
            )
            gateway = LLMGateway(Settings(litellm_master_key=SecretStr("unit-test-key")))
            with self.assertRaisesRegex(LLMGatewayError, "returned no text"):
                await gateway.complete_text(
                    model="gpt-oss-20b",
                    system_prompt="system",
                    user_prompt="user",
                    temperature=0,
                    max_tokens=1200,
                    reject_truncated=True,
                )

    async def test_missing_master_key_fails_without_creating_client(self) -> None:
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span([])),
        ):
            gateway = LLMGateway(Settings(litellm_master_key=None))
            with self.assertRaisesRegex(LLMGatewayError, "LITELLM_MASTER_KEY"):
                await gateway.complete_text(
                    model="gpt-oss-20b",
                    system_prompt="system",
                    user_prompt="user",
                    temperature=0,
                    max_tokens=32,
                )
        client_factory.assert_not_called()

    async def test_aclose_closes_and_clears_loop_client(self) -> None:
        with (
            patch("app.services.llm_gateway.AsyncOpenAI") as client_factory,
            patch("app.services.llm_gateway.logfire.span", side_effect=self.fake_span([])),
        ):
            client_factory.return_value.chat.completions.with_raw_response.create = AsyncMock(
                return_value=self.raw_response("ok")
            )
            client_factory.return_value.close = AsyncMock()
            gateway = LLMGateway(Settings(litellm_master_key=SecretStr("unit-test-key")))
            await gateway.complete_text(
                model="gpt-oss-20b",
                system_prompt="system",
                user_prompt="user",
                temperature=0,
                max_tokens=32,
            )
            await gateway.aclose()
            await gateway.aclose()
        client_factory.return_value.close.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
