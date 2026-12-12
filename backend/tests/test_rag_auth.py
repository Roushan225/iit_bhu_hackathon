import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api.auth import require_rag_access
from app.core.config import Settings
from app.main import app
from app.schemas.auth import ReviewerUser


class RagAuthTests(unittest.TestCase):
    def test_accepts_configured_bearer_token(self) -> None:
        settings = Settings(rag_api_token=SecretStr("test-token-for-unit-tests"))
        with patch("app.api.auth.get_settings", return_value=settings):
            require_rag_access("Bearer test-token-for-unit-tests")

    def test_accepts_token_with_accidental_outer_whitespace(self) -> None:
        settings = Settings(rag_api_token=SecretStr(" test-token-for-unit-tests \t"))
        with patch("app.api.auth.get_settings", return_value=settings):
            require_rag_access("Bearer  test-token-for-unit-tests \t")

    def test_rejects_wrong_token(self) -> None:
        settings = Settings(rag_api_token=SecretStr("test-token-for-unit-tests"))
        with patch("app.api.auth.get_settings", return_value=settings):
            with self.assertRaises(HTTPException) as raised:
                require_rag_access("Bearer wrong-token")
        self.assertEqual(raised.exception.status_code, 401)

    def test_fails_closed_when_token_is_not_configured(self) -> None:
        settings = Settings(rag_api_token=None)
        with patch("app.api.auth.get_settings", return_value=settings):
            with self.assertRaises(HTTPException) as raised:
                require_rag_access("Bearer any-token")
        self.assertEqual(raised.exception.status_code, 503)

    def test_fails_closed_when_configured_token_contains_only_whitespace(self) -> None:
        settings = Settings(rag_api_token=SecretStr(" \t "))
        with patch("app.api.auth.get_settings", return_value=settings):
            with self.assertRaises(HTTPException) as raised:
                require_rag_access("Bearer any-token")
        self.assertEqual(raised.exception.status_code, 503)

    def test_missing_authorization_is_rejected(self) -> None:
        settings = Settings(rag_api_token=SecretStr("test-token-for-unit-tests"))
        with patch("app.api.auth.get_settings", return_value=settings):
            with self.assertRaises(HTTPException) as raised:
                require_rag_access(None)
        self.assertEqual(raised.exception.status_code, 401)

    def test_accepts_authenticated_reviewer_session_token(self) -> None:
        settings = Settings(rag_api_token=SecretStr("test-token-for-unit-tests"))
        reviewer = ReviewerUser(
            reviewer_id="REV-1",
            email="reviewer@example.com",
            full_name="Priya Sharma",
            role="procurement_reviewer",
        )
        with (
            patch("app.api.auth.get_settings", return_value=settings),
            patch("app.api.auth.get_optional_reviewer", return_value=reviewer),
        ):
            require_rag_access("Bearer valid-reviewer-session-token")


class PublicRagRoutesTests(unittest.TestCase):
    def test_rag_routes_allow_unauthenticated_access(self) -> None:
        with (
            patch("app.api.routes.rag.generate_answer", return_value={
                "answer": "Public access works.",
                "sources": [],
                "timings": {
                    "retrieval_latency_ms": 0.0,
                    "generation_latency_ms": 0.0,
                    "total_pipeline_latency_ms": 0.0,
                },
            }),
            TestClient(app) as client,
        ):
            response = client.post(
                "/api/rag/generate",
                json={"question": "In the uploaded documents: How many quotes are required?", "top_k": 5},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["answer"], "Public access works.")


if __name__ == "__main__":
    unittest.main()
