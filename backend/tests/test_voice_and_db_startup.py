import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from livekit.agents import ModelSettings, llm
from pydantic import SecretStr

from app.core.config import Settings
from app.db.session import get_engine
from app.guardrails.rate_limit import RateLimiter
from app.main import app
from app.services.llm_gateway import get_llm_gateway
from app.services.procurement_app import _map_compliance_status
from app.voice.agent import ProcurementVoiceAgent


class StartupAndDbTests(unittest.TestCase):
    def test_fastapi_lifespan_closes_active_llm_gateway(self):
        with TestClient(app) as client:
            get_llm_gateway()
            resp = client.get("/health")
            self.assertEqual(resp.status_code, 200)

    def test_whitespace_database_url_raises_runtime_error(self):
        get_engine.cache_clear()
        try:
            with patch("app.db.session.get_settings", return_value=Settings(_env_file=None, database_url="   ")):
                with self.assertRaisesRegex(RuntimeError, "DATABASE_URL is not configured"):
                    get_engine()
        finally:
            get_engine.cache_clear()

    def test_compliance_status_preserves_suspended_and_restricted(self):
        self.assertEqual(_map_compliance_status("Active"), "active")
        self.assertEqual(_map_compliance_status("Inactive"), "inactive")
        self.assertEqual(_map_compliance_status("Suspended"), "suspended")
        self.assertEqual(_map_compliance_status("Restricted"), "restricted")
        self.assertEqual(_map_compliance_status("Under Review"), "unknown")


class VoiceIntegrationTests(unittest.IsolatedAsyncioTestCase):
    def test_voice_session_validates_config_and_returns_jwt(self):
        with (
            patch("app.api.auth._model_quota", RateLimiter(limit=30, window_seconds=60)),
            TestClient(app) as client,
        ):
            missing = Settings(_env_file=None, livekit_url=None, livekit_api_key=None, livekit_api_secret=None)
            with patch("app.api.routes.voice.get_settings", return_value=missing):
                r_missing = client.post("/api/voice/session")
            self.assertEqual(r_missing.status_code, 503)

            bad_scheme = Settings(
                _env_file=None,
                livekit_url="https://example.livekit.cloud",
                livekit_api_key=SecretStr("testkey"),
                livekit_api_secret=SecretStr("testsecret123456789012345678901234"),
            )
            with patch("app.api.routes.voice.get_settings", return_value=bad_scheme):
                r_bad = client.post("/api/voice/session")
            self.assertEqual(r_bad.status_code, 503)

            valid = Settings(
                _env_file=None,
                livekit_url="wss://example.livekit.cloud",
                livekit_api_key=SecretStr("testkey"),
                livekit_api_secret=SecretStr("testsecret123456789012345678901234"),
            )
            with patch("app.api.routes.voice.get_settings", return_value=valid):
                r_ok = client.post("/api/voice/session")
            self.assertEqual(r_ok.status_code, 200)
            body = r_ok.json()
            self.assertEqual(body["url"], "wss://example.livekit.cloud")
            self.assertTrue(body["token"])

    async def test_voice_agent_llm_node_routes_rpc_and_handles_failure(self):
        perform_rpc = AsyncMock(return_value="Got it — 5 laptops.")
        room = SimpleNamespace(
            remote_participants={"p1": SimpleNamespace(identity="user-abc")},
            local_participant=SimpleNamespace(perform_rpc=perform_rpc),
        )
        agent = ProcurementVoiceAgent(room)
        ctx = llm.ChatContext()
        ctx.add_message(role="user", content="Need 5 laptops")
        chunks = [chunk async for chunk in agent.llm_node(ctx, [], ModelSettings())]
        self.assertEqual(chunks, ["Got it — 5 laptops."])
        perform_rpc.assert_awaited_once_with(
            destination_identity="user-abc",
            method="procurepilot.intake",
            payload="Need 5 laptops",
            response_timeout=120,
        )

        perform_rpc.side_effect = RuntimeError("rpc timeout")
        fallback_chunks = [chunk async for chunk in agent.llm_node(ctx, [], ModelSettings())]
        self.assertEqual(
            fallback_chunks,
            ["I could not process that request. Please try again or use the chat box."],
        )


if __name__ == "__main__":
    unittest.main()
