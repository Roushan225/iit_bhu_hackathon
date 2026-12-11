import unittest
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import SecretStr

from app.api.auth import require_rag_access
from app.core.config import Settings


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


if __name__ == "__main__":
    unittest.main()
