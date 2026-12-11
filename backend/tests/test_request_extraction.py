import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.core.config import Settings
from app.schemas.procurement import PurchaseRequestDetails
from app.services.llm_gateway import LLMGatewayError
from app.tools.orchestrator import RequestUnderstandingError, extract_request_details


class RequestExtractionTests(unittest.IsolatedAsyncioTestCase):
    async def test_extraction_uses_the_configured_gateway_alias_and_json_mode(self) -> None:
        gateway = SimpleNamespace(
            complete_text=AsyncMock(
                return_value=(
                    '{"item_description":"Monitors","quantity":3,"budget_amount":null,'
                    '"currency":null,"specifications":"design lab","deadline":null}'
                )
            )
        )
        with patch("app.tools.orchestrator.get_llm_gateway", return_value=gateway):
            result = await extract_request_details("Buy 3 monitors", Settings())

        self.assertEqual(
            result,
            PurchaseRequestDetails(
                item_description="Monitors", quantity=3, specifications=["design lab"]
            ),
        )
        call = gateway.complete_text.await_args.kwargs
        self.assertEqual(call["model"], "gpt-oss-20b")
        self.assertTrue(call["json_mode"])

    async def test_gateway_failure_maps_to_safe_request_error(self) -> None:
        gateway = SimpleNamespace(
            complete_text=AsyncMock(side_effect=LLMGatewayError("LiteLLM Proxy is unavailable"))
        )
        with patch("app.tools.orchestrator.get_llm_gateway", return_value=gateway):
            with self.assertRaises(RequestUnderstandingError):
                await extract_request_details("Buy 3 monitors", Settings())


if __name__ == "__main__":
    unittest.main()
