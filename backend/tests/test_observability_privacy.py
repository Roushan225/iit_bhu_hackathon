import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from logfire._internal.scrubbing import Scrubber
from pydantic import SecretStr

from app.core.config import Settings
from app.core.observability import (
    _LOGFIRE_EXTRA_SCRUB_PATTERNS,
    configure_logfire,
    safe_fastapi_request_attributes,
)


class ObservabilityPrivacyTests(unittest.TestCase):
    def test_logfire_scrubbing_patterns_compile_and_preserve_privacy(self):
        # Constructing the SDK scrubber compiles the patterns as Logfire does,
        # including its combined-pattern compilation path.
        scrubber = Scrubber(_LOGFIRE_EXTRA_SCRUB_PATTERNS)
        attributes = {
            "USER_PROMPT": "SYNTHETIC_PROMPT_CANARY",
            "db.STATEMENT": "SYNTHETIC_SQL_CANARY",
            "status": "ordinary healthy response",
        }

        scrubbed, _ = scrubber.scrub_value(("attributes",), attributes)
        serialized = json.dumps(scrubbed)

        self.assertNotIn("SYNTHETIC_PROMPT_CANARY", serialized)
        self.assertNotIn("SYNTHETIC_SQL_CANARY", serialized)
        self.assertIn("[Scrubbed", scrubbed["USER_PROMPT"])
        self.assertIn("[Scrubbed", scrubbed["db.STATEMENT"])
        self.assertEqual(scrubbed["status"], "ordinary healthy response")

    def test_real_fastapi_application_starts_with_logfire_enabled(self):
        backend_dir = Path(__file__).resolve().parents[1]
        env = os.environ.copy()
        result = subprocess.run(
            [
                sys.executable,
                "-c",
                "from app.main import app; assert app.title == 'ProcurePilot API'; print('APP_STARTED')",
            ],
            cwd=backend_dir,
            env=env,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )

        self.assertEqual(
            result.returncode,
            0,
            "real FastAPI application failed to initialize with Logfire enabled",
        )
        self.assertIn("APP_STARTED", result.stdout)

    def test_fastapi_mapper_drops_values_and_validation_errors(self):
        sentinel = "SENSITIVE_REQUEST_VENDOR_PRICE_SAMPLE"
        request = SimpleNamespace(
            scope={"route": SimpleNamespace(path="/api/agents/finance/evaluate")},
            method="POST",
        )
        captured = safe_fastapi_request_attributes(
            request,
            {
                "values": {"request": sentinel},
                "errors": [{"input": sentinel}],
                "authorization": sentinel,
            },
        )

        self.assertEqual(
            captured,
            {
                "http.route": "/api/agents/finance/evaluate",
                "http.request.method": "POST",
            },
        )
        self.assertNotIn(sentinel, repr(captured))

    def test_fastapi_mapper_preserves_active_correlation_id(self):
        request = SimpleNamespace(
            scope={"route": SimpleNamespace(path="/api/agents/finance/evaluate")},
            method="POST",
        )
        with patch(
            "app.core.observability.current_correlation_id",
            return_value="random-correlation-id",
        ):
            captured = safe_fastapi_request_attributes(request, {})

        self.assertEqual(captured["correlation_id"], "random-correlation-id")

    def test_logfire_uses_safe_pydantic_and_fastapi_instrumentation(self):
        settings = Settings(_env_file=None, logfire_token=SecretStr("test-logfire-token"))
        app = SimpleNamespace(state=SimpleNamespace())
        with (
            patch("app.core.observability.get_settings", return_value=settings),
            patch("app.core.observability.logfire.configure") as configure,
            patch("app.core.observability.logfire.instrument_pydantic") as instrument_pydantic,
            patch("app.core.observability.logfire.instrument_fastapi") as instrument_fastapi,
            patch("app.core.observability.logfire.instrument_psycopg") as instrument_psycopg,
            patch("app.core.observability._CONFIGURED", False),
            patch("app.core.observability._PSYCOPG_INSTRUMENTED", False),
        ):
            self.assertTrue(configure_logfire(app=app))

        configure.assert_called_once()
        configure_kwargs = configure.call_args.kwargs
        self.assertFalse(configure_kwargs["inspect_arguments"])
        self.assertFalse(configure_kwargs["add_baggage_to_attributes"])
        self.assertIsInstance(configure_kwargs["scrubbing"].extra_patterns, list)
        instrument_pydantic.assert_called_once_with(record="metrics")
        instrument_fastapi.assert_called_once_with(
            app,
            capture_headers=False,
            request_attributes_mapper=safe_fastapi_request_attributes,
        )
        instrument_psycopg.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()
