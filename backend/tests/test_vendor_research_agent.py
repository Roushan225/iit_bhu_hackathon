import asyncio
import unittest
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.core.config import Settings
from app.schemas.vendor_research import VendorResearchRequest, VendorResearchResponse
from app.services.llm_gateway import LLMGatewayError
from app.agents.vendor_research import run_vendor_research


def make_request(*, incomplete: bool = False) -> VendorResearchRequest:
    common = {
        "currency": "USD",
        "line_items": [{"description": "HDMI monitor", "quantity": 2, "unit_price": 100}],
    }
    quotes = [
        {"vendor_name": "Apex", **common, "delivery_days": 3,
         "delivery_evidence_reference": "quote-apex", "performance": {
             "completed_orders": 5, "on_time_deliveries": 4, "late_deliveries": 1,
             "evidence_reference": "history-apex",
         }},
        {"vendor_name": "Beacon", **common, "line_items": [
            {"description": "HDMI monitor", "quantity": 2, "unit_price": 120}
        ], "delivery_days": 6, "delivery_evidence_reference": "quote-beacon"},
        {"vendor_name": "Cobalt", **common, "line_items": [
            {"description": "HDMI monitor", "quantity": 2, "unit_price": 180}
        ]},
    ]
    if incomplete:
        for quote in quotes:
            quote.pop("delivery_days", None)
            quote.pop("delivery_evidence_reference", None)
            quote.pop("performance", None)
    return VendorResearchRequest(
        purchase_request_id="PR-TEST",
        requested_item_description="HDMI monitor",
        requested_quantity=2,
        required_specifications=["HDMI"],
        maximum_delivery_days=7,
        quotes=quotes,
    )


def collect_spans(records):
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
        records.append(record)
        yield Span(record)

    return span


class VendorResearchAgentTests(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = Settings(_env_file=None)

    def gateway(self, result="Apex has the lowest quoted cost. Delivery evidence is missing for Cobalt."):
        return SimpleNamespace(
            complete_text=AsyncMock(return_value=result),
            aclose=AsyncMock(),
        )

    def test_success_uses_120b_alias_and_preserves_python_rankings(self) -> None:
        gateway = self.gateway()
        with patch("app.agents.vendor_research.get_llm_gateway", return_value=gateway):
            result = run_vendor_research(make_request(), self.settings)

        self.assertEqual(result.explanation, "Apex has the lowest quoted cost. Delivery evidence is missing for Cobalt.")
        gateway.complete_text.assert_awaited_once()
        self.assertEqual(gateway.complete_text.await_args.kwargs["model"], "gpt-oss-120b")
        self.assertEqual([quote.vendor_name for quote in sorted(result.quotes, key=lambda q: q.rank)],
                         ["Apex", "Beacon", "Cobalt"])
        self.assertEqual(result.lowest_cost_vendor, "Apex")
        self.assertEqual([quote.rank for quote in result.quotes], [1, 2, 3])

    def test_empty_primary_gemini_fallback_explanation_is_reported_safely(self) -> None:
        explanation = "Apex has the lowest calculated quote."
        gateway = self.gateway(explanation)

        async def return_fallback_text(**kwargs):
            kwargs["diagnostics"].update(
                {
                    "agent_name": "vendor_research",
                    "model_alias": "gpt-oss-120b",
                    "response_category": "text",
                    "primary_response_category": "empty",
                    "finish_reason": "stop",
                    "primary_finish_reason": "stop",
                    "fallback_finish_reason": "stop",
                    "fallback_response_category": "text",
                    "fallback_model_alias": "gemini-fallback",
                    "fallback_attempted": True,
                    "fallback_succeeded": True,
                }
            )
            return explanation

        gateway.complete_text.side_effect = return_fallback_text
        spans = []
        with (
            patch("app.agents.vendor_research.get_llm_gateway", return_value=gateway),
            patch("app.agents.vendor_research.logfire.span", side_effect=collect_spans(spans)),
        ):
            result = run_vendor_research(make_request(), self.settings)

        self.assertEqual(result.explanation, explanation)
        self.assertEqual(gateway.complete_text.await_args.kwargs["model"], "gpt-oss-120b")
        self.assertEqual(spans[0]["agent_name"], "vendor_research")
        self.assertEqual(spans[0]["model_alias"], "gpt-oss-120b")
        self.assertEqual(spans[0]["primary_response_category"], "empty")
        self.assertEqual(spans[0]["response_category"], "accepted")
        self.assertEqual(spans[0]["fallback_model_alias"], "gemini-fallback")
        self.assertTrue(spans[0]["fallback_attempted"])
        self.assertTrue(spans[0]["fallback_succeeded"])
        self.assertEqual(spans[0]["finish_reason"], "stop")
        self.assertNotIn("PR-TEST", repr(spans))
        self.assertNotIn("Apex", repr(spans))
        self.assertEqual([quote.rank for quote in result.quotes], [1, 2, 3])

    def test_gateway_failure_keeps_deterministic_results(self) -> None:
        gateway = self.gateway()
        gateway.complete_text.side_effect = LLMGatewayError("LiteLLM Proxy is unavailable")
        with patch("app.agents.vendor_research.get_llm_gateway", return_value=gateway):
            result = run_vendor_research(make_request(), self.settings)

        self.assertIsNone(result.explanation)
        self.assertEqual(result.lowest_cost_vendor, "Apex")
        self.assertEqual([quote.rank for quote in result.quotes], [1, 2, 3])
        self.assertEqual(result.quotes[0].calculated_total, 200)

    def test_timeout_and_malformed_response_are_optional(self) -> None:
        for result_or_error in (asyncio.TimeoutError(), "{}", None, "x" * 2001):
            gateway = self.gateway()
            if isinstance(result_or_error, BaseException):
                gateway.complete_text.side_effect = result_or_error
            else:
                gateway.complete_text.return_value = result_or_error
            with self.subTest(response=type(result_or_error).__name__), patch(
                "app.agents.vendor_research.get_llm_gateway", return_value=gateway
            ):
                result = run_vendor_research(make_request(), self.settings)
            self.assertIsNone(result.explanation)
            self.assertEqual(result.lowest_cost_vendor, "Apex")

    def test_incomplete_vendor_data_is_supplied_and_reported(self) -> None:
        gateway = self.gateway("History and delivery information were not supplied.")
        with patch("app.agents.vendor_research.get_llm_gateway", return_value=gateway):
            result = run_vendor_research(make_request(incomplete=True), self.settings)

        prompt = gateway.complete_text.await_args.kwargs["user_prompt"]
        self.assertIn('"delivery_days":null', prompt)
        self.assertIn('"reliability_percent":null', prompt)
        self.assertTrue(any("No vendor delivery-history data" in warning for warning in result.warnings))
        self.assertTrue(any("delivery timelines are missing" in warning for warning in result.warnings))
        self.assertEqual(result.explanation, "History and delivery information were not supplied.")

    def test_old_api_response_payload_remains_valid(self) -> None:
        gateway = self.gateway()
        with patch("app.agents.vendor_research.get_llm_gateway", return_value=gateway):
            result = run_vendor_research(make_request(), self.settings)

        payload = result.model_dump(mode="json")
        payload.pop("explanation")
        legacy_client_payload = VendorResearchResponse.model_validate(payload)
        self.assertIsNone(legacy_client_payload.explanation)
        self.assertEqual(legacy_client_payload.lowest_cost_vendor, "Apex")


if __name__ == "__main__":
    unittest.main()
