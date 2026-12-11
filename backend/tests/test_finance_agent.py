import asyncio
import unittest
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.agents.finance import run_finance_agent
from app.core.config import Settings
from app.schemas.finance import (
    BudgetSnapshot,
    FinanceEvaluationRequest,
    FinanceEvaluationResponse,
)
from app.services.llm_gateway import LLMGatewayError


def make_request(*, incomplete: bool = False) -> FinanceEvaluationRequest:
    quotes = [
        {
            "vendor_name": "Apex",
            "currency": "USD",
            "line_items": [{"description": "Monitor", "quantity": 2, "unit_price": 100}],
            "tax_amount": 10,
            "shipping_amount": 5,
            "discount_amount": 5,
            "stated_total": 205,
            "payment_terms": "Net 30",
        },
        {
            "vendor_name": "Beacon",
            "currency": "USD",
            "line_items": [{"description": "Monitor", "quantity": 2, "unit_price": 120}],
            "stated_total": None if incomplete else 240,
            "payment_terms": None if incomplete else "Net 45",
        },
    ]
    return FinanceEvaluationRequest(
        purchase_request_id="PR-FIN-TEST",
        budget=None if incomplete else BudgetSnapshot(
            currency="USD", allocated_amount=230, committed_amount=0
        ),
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


class FinanceAgentTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.settings = Settings(_env_file=None)

    def gateway(self, result="Apex's calculated total is within the supplied budget; payment terms differ."):
        return SimpleNamespace(complete_text=AsyncMock(return_value=result))

    async def test_success_uses_20b_alias_and_preserves_python_calculations(self) -> None:
        gateway = self.gateway()
        with patch("app.agents.finance.get_llm_gateway", return_value=gateway):
            result = await run_finance_agent(make_request(), self.settings)

        self.assertEqual(
            result.explanation,
            "Apex's calculated total is within the supplied budget; payment terms differ.",
        )
        gateway.complete_text.assert_awaited_once()
        self.assertEqual(gateway.complete_text.await_args.kwargs["model"], "gpt-oss-20b")
        self.assertEqual(result.quotes[0].calculated_total, 210)
        self.assertEqual(result.quotes[1].calculated_total, 240)
        self.assertEqual(result.lowest_cost_vendor, "Apex")
        self.assertEqual(result.potential_savings_vs_next_quote, 30)
        self.assertEqual(result.budget.status, "within_budget")
        self.assertIn("Apex: Stated total is 5.00 USD lower than calculated.", result.warnings)
        self.assertTrue(result.payment_terms.review_recommended)

    async def test_empty_primary_gemini_fallback_explanation_is_reported_safely(self) -> None:
        gateway = self.gateway("Apex's calculated result is within the supplied budget.")
        async def return_fallback_text(**kwargs):
            kwargs["diagnostics"].update(
                {
                    "agent_name": "finance",
                    "model_alias": "gpt-oss-20b",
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
            return "Apex's calculated result is within the supplied budget."
        gateway.complete_text.side_effect = return_fallback_text
        spans = []
        with (
            patch("app.agents.finance.get_llm_gateway", return_value=gateway),
            patch("app.agents.finance.logfire.span", side_effect=collect_spans(spans)),
        ):
            result = await run_finance_agent(make_request(), self.settings)

        self.assertIsNotNone(result.explanation)
        self.assertEqual(gateway.complete_text.await_args.kwargs["model"], "gpt-oss-20b")
        self.assertEqual(spans[0]["agent_name"], "finance")
        self.assertEqual(spans[0]["model_alias"], "gpt-oss-20b")
        self.assertEqual(spans[0]["primary_response_category"], "empty")
        self.assertEqual(spans[0]["response_category"], "accepted")
        self.assertEqual(spans[0]["fallback_model_alias"], "gemini-fallback")
        self.assertTrue(spans[0]["fallback_attempted"])
        self.assertTrue(spans[0]["fallback_succeeded"])
        self.assertEqual(spans[0]["finish_reason"], "stop")
        self.assertNotIn("PR-FIN-TEST", repr(spans))
        self.assertNotIn("Apex", repr(spans))
        self.assertEqual(result.lowest_cost_vendor, "Apex")

    async def test_gateway_error_preserves_deterministic_findings(self) -> None:
        gateway = self.gateway()
        gateway.complete_text.side_effect = LLMGatewayError("LiteLLM Proxy is unavailable")
        with patch("app.agents.finance.get_llm_gateway", return_value=gateway):
            result = await run_finance_agent(make_request(), self.settings)

        self.assertIsNone(result.explanation)
        self.assertEqual(result.quotes[0].calculated_total, 210)
        self.assertEqual(result.lowest_cost_vendor, "Apex")
        self.assertEqual(result.budget.status, "within_budget")
        self.assertTrue(result.payment_terms.review_recommended)

    async def test_timeout_preserves_deterministic_results(self) -> None:
        gateway = self.gateway()
        gateway.complete_text.side_effect = asyncio.TimeoutError()
        with patch("app.agents.finance.get_llm_gateway", return_value=gateway):
            result = await run_finance_agent(make_request(), self.settings)

        self.assertIsNone(result.explanation)
        self.assertEqual(result.quotes[0].calculated_total, 210)
        self.assertEqual(result.lowest_cost_vendor, "Apex")

    async def test_incomplete_financial_information_is_not_invented(self) -> None:
        gateway = self.gateway("Budget, final quote total, and Beacon payment terms were not supplied.")
        with patch("app.agents.finance.get_llm_gateway", return_value=gateway):
            result = await run_finance_agent(make_request(incomplete=True), self.settings)

        prompt = gateway.complete_text.await_args.kwargs["user_prompt"]
        self.assertIn('"budget":null', prompt)
        self.assertIn('"stated_total":null', prompt)
        self.assertIn('"payment_terms":null', prompt)
        self.assertIn("No budget snapshot was provided", prompt)
        self.assertIsNone(result.budget)
        self.assertEqual(
            result.explanation,
            "Budget, final quote total, and Beacon payment terms were not supplied.",
        )

    async def test_malformed_or_oversized_explanation_is_discarded(self) -> None:
        for answer in ("{}", None, "", "x" * 2001):
            gateway = self.gateway(answer)
            with self.subTest(answer=type(answer).__name__), patch(
                "app.agents.finance.get_llm_gateway", return_value=gateway
            ):
                result = await run_finance_agent(make_request(), self.settings)
            self.assertIsNone(result.explanation)
            self.assertEqual(result.lowest_cost_vendor, "Apex")

    async def test_output_token_limit_exhaustion_preserves_finance_results(self) -> None:
        gateway = self.gateway()
        gateway.complete_text.side_effect = LLMGatewayError(
            "LiteLLM response reached output token limit"
        )
        with patch("app.agents.finance.get_llm_gateway", return_value=gateway):
            result = await run_finance_agent(make_request(), self.settings)

        self.assertIsNone(result.explanation)
        self.assertEqual(gateway.complete_text.await_args.kwargs["model"], "gpt-oss-20b")
        self.assertEqual(gateway.complete_text.await_args.kwargs["max_tokens"], 1200)
        self.assertTrue(gateway.complete_text.await_args.kwargs["reject_truncated"])
        self.assertEqual(result.quotes[0].calculated_total, 210)
        self.assertEqual(result.quotes[1].calculated_total, 240)
        self.assertEqual(result.lowest_cost_vendor, "Apex")
        self.assertEqual(result.budget.status, "within_budget")

    async def test_legacy_api_response_payload_remains_valid(self) -> None:
        gateway = self.gateway()
        with patch("app.agents.finance.get_llm_gateway", return_value=gateway):
            result = await run_finance_agent(make_request(), self.settings)

        payload = result.model_dump(mode="json")
        payload.pop("explanation")
        legacy_payload = FinanceEvaluationResponse.model_validate(payload)
        self.assertIsNone(legacy_payload.explanation)
        self.assertEqual(legacy_payload.lowest_cost_vendor, "Apex")


if __name__ == "__main__":
    unittest.main()
