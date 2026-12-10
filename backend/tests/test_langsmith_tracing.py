import os
import unittest
from contextlib import contextmanager
from unittest.mock import patch

from pydantic import BaseModel

from app.core.config import Settings
from app.core.tracing import _get_client, langsmith_trace_context, trace_inputs


class RequestData(BaseModel):
    item: str


class LangSmithTracingTests(unittest.TestCase):
    def test_legacy_environment_names_are_supported(self):
        variables = {
            "LANGCHAIN_TRACING_V2": "true",
            "LANGCHAIN_API_KEY": "test-key",
            "LANGCHAIN_ENDPOINT": "https://example.test",
            "LANGCHAIN_PROJECT": "test-project",
        }
        with patch.dict(os.environ, variables, clear=True):
            settings = Settings(_env_file=None)

        self.assertTrue(settings.langsmith_tracing)
        self.assertEqual(settings.langsmith_api_key.get_secret_value(), "test-key")
        self.assertEqual(settings.langsmith_endpoint, "https://example.test")
        self.assertEqual(settings.langsmith_project, "test-project")

    def test_tracing_requires_api_key_when_enabled(self):
        with self.assertRaisesRegex(ValueError, "API_KEY"):
            Settings(_env_file=None, langsmith_tracing=True)

    def test_trace_context_uses_configured_project_and_tags(self):
        settings = Settings(
            _env_file=None,
            langsmith_tracing=True,
            langsmith_api_key="test-key",
            langsmith_endpoint="https://example.test",
            langsmith_project="test-project",
        )
        calls = []

        @contextmanager
        def fake_tracing_context(**kwargs):
            calls.append(kwargs)
            yield

        with (
            patch("app.core.tracing._get_client", return_value=object()),
            patch("app.core.tracing.tracing_context", fake_tracing_context),
        ):
            with langsmith_trace_context(settings, "agent", "finance"):
                pass

        self.assertEqual(calls[0]["project_name"], "test-project")
        self.assertEqual(calls[0]["tags"], ["agent", "finance"])
        self.assertTrue(calls[0]["enabled"])

    def test_client_uses_configured_endpoint_and_key(self):
        _get_client.cache_clear()
        try:
            with patch("app.core.tracing.Client") as client:
                _get_client("https://example.test", "test-key")

            client.assert_called_once_with(api_url="https://example.test", api_key="test-key")
        finally:
            _get_client.cache_clear()

    def test_trace_inputs_omit_settings_and_serialize_models(self):
        inputs = {
            "request": RequestData(item="monitor"),
            "settings": Settings(_env_file=None),
        }

        self.assertEqual(trace_inputs(inputs), {"request": {"item": "monitor"}})


if __name__ == "__main__":
    unittest.main()
