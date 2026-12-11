import os
import unittest
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from pydantic import BaseModel

from app.core.config import Settings
from app.core.observability import safe_starlette_request_hook
from app.core.tracing import (
    CorrelationIdMiddleware,
    _get_client,
    langsmith_trace_context,
    trace_inputs,
    trace_outputs,
)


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
        # Keep developer credentials from backend/.env or the process environment
        # from changing this missing-key validation case.
        with patch.dict(os.environ, {}, clear=True):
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
        self.assertEqual(calls[0]["metadata"]["agent_name"], "finance")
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

        self.assertEqual(trace_inputs(inputs), {"outcome": "started", "input_type": "RequestData"})

    def test_trace_processors_omit_sensitive_nested_values(self):
        class SensitiveRequest(BaseModel):
            request_text: str
            purchase_request_id: str
            quotes: list[dict]
            budget: dict

        class SensitiveResponse(BaseModel):
            explanation: str | None
            findings: list[dict]
            policy_sources: list[dict]

        sentinel = "SENSITIVE_SENTINEL_VENDOR_PRICE_BUDGET_EXCERPT"
        request = SensitiveRequest(
            request_text=sentinel,
            purchase_request_id=sentinel,
            quotes=[{"vendor_name": sentinel, "price": sentinel}],
            budget={"amount": sentinel},
        )
        response = SensitiveResponse(
            explanation=sentinel,
            findings=[{"message": sentinel, "vendor_name": sentinel}],
            policy_sources=[{"excerpt": sentinel}],
        )

        captured_inputs = trace_inputs({"request": request, "request_text": sentinel})
        captured_outputs = trace_outputs({"output": response})
        rendered = repr((captured_inputs, captured_outputs))

        self.assertNotIn(sentinel, rendered)
        self.assertEqual(captured_inputs["counts"]["quotes"], 1)
        self.assertEqual(captured_outputs["counts"]["findings"], 1)
        self.assertTrue(captured_outputs["explanation_generated"])

    def test_correlation_middleware_propagates_only_random_id_to_langsmith(self):
        captured = {}
        @contextmanager
        def fake_tracing_context(**kwargs):
            captured.update(kwargs)
            yield

        settings = Settings(
            _env_file=None,
            langsmith_tracing=True,
            langsmith_api_key="test-key",
            langsmith_endpoint="https://example.test",
        )
        response_messages = []
        logfire_attributes = {}

        async def send(message):
            response_messages.append(message)

        async def inner(scope, receive, send):
            with langsmith_trace_context(settings, "agent", "compliance"):
                safe_starlette_request_hook(
                    SimpleNamespace(
                        set_attribute=lambda key, value: logfire_attributes.update({key: value})
                    ),
                    {"type": "http", "method": "POST", "path": "/private/123"},
                )
                await send({"type": "http.response.start", "status": 200, "headers": []})
                await send({"type": "http.response.body", "body": b"ok"})

        async def run():
            middleware = CorrelationIdMiddleware(inner)
            with (
                patch("app.core.tracing._get_client", return_value=object()),
                patch("app.core.tracing.tracing_context", fake_tracing_context),
            ):
                await middleware(
                    {"type": "http", "method": "POST", "path": "/private/123", "headers": []},
                    lambda: None,
                    send,
                )

        import asyncio
        asyncio.run(run())

        headers = dict(response_messages[0]["headers"])
        response_id = headers[b"x-correlation-id"].decode()
        self.assertEqual(captured["metadata"]["correlation_id"], response_id)
        self.assertEqual(captured["metadata"]["agent_name"], "compliance")
        self.assertEqual(logfire_attributes["correlation_id"], response_id)
        self.assertNotIn("/private/123", repr((captured, logfire_attributes)))


class LangSmithRunPrivacyTests(unittest.IsolatedAsyncioTestCase):
    async def test_agent_runs_filter_canaries_and_carry_middleware_correlation(self):
        from langsmith import Client

        from app.agents import compliance, finance, procurement, vendor_research
        from app.core.tracing import tracing_context
        from app.schemas.compliance import ComplianceEvaluationRequest
        from app.schemas.finance import FinanceEvaluationRequest
        from app.schemas.procurement import ProcurementEvaluationRequest
        from app.schemas.vendor_research import VendorResearchRequest
        from tests.test_compliance_agent import make_request as make_compliance_request
        from tests.test_finance_agent import make_request as make_finance_request
        from tests.test_vendor_research_agent import make_request as make_vendor_request

        canaries = (
            "PRIVATE_REQUEST_CANARY",
            "PRIVATE_EVIDENCE_CANARY",
            "PRIVATE_PROVIDER_RESPONSE_CANARY",
            "PRIVATE_API_KEY_CANARY",
        )
        settings = Settings(
            _env_file=None,
            langsmith_tracing=True,
            langsmith_api_key="synthetic-test-key",
            langsmith_endpoint="https://example.test",
            langsmith_project="privacy-test",
        )
        fake_client = Client.__new__(Client)
        fake_client.otel_exporter = None
        run_records = []

        def capture(phase):
            def record(run, *args, **kwargs):
                run_records.append(
                    {
                        "phase": phase,
                        "name": run.name,
                        "inputs": run.inputs,
                        "outputs": run.outputs,
                        "metadata": (run.extra or {}).get("metadata"),
                        "error": run.error,
                    }
                )
            return record

        async def through_middleware(agent_name, callback):
            response_messages = []

            async def send(message):
                response_messages.append(message)

            async def app(scope, receive, send_inner):
                with langsmith_trace_context(settings, "agent", agent_name):
                    try:
                        result = callback()
                        if hasattr(result, "__await__"):
                            await result
                    except Exception:
                        # Exercise failure runs without exposing exception text in the test output.
                        pass
                    await send_inner(
                        {"type": "http.response.start", "status": 200, "headers": []}
                    )
                    await send_inner({"type": "http.response.body", "body": b"ok"})

            await CorrelationIdMiddleware(app)(
                {"type": "http", "method": "POST", "path": "/synthetic", "headers": []},
                lambda: None,
                send,
            )
            headers = dict(response_messages[0]["headers"])
            return headers[b"x-correlation-id"].decode("ascii")

        procurement_request = ProcurementEvaluationRequest(
            purchase_request_id=canaries[0],
            request_text=canaries[0],
            request_details={"item_description": canaries[1]},
        )
        vendor_request = make_vendor_request().model_copy(
            update={
                "purchase_request_id": canaries[0],
                "requested_item_description": canaries[1],
            }
        )
        finance_request = make_finance_request().model_copy(
            update={"purchase_request_id": canaries[0], "policy_question": canaries[1]}
        )
        compliance_request = make_compliance_request(search=False).model_copy(
            update={
                "purchase_request_id": canaries[0],
                "policy_question": canaries[1],
            }
        )
        self.assertIsInstance(procurement_request, ProcurementEvaluationRequest)
        self.assertIsInstance(vendor_request, VendorResearchRequest)
        self.assertIsInstance(finance_request, FinanceEvaluationRequest)
        self.assertIsInstance(compliance_request, ComplianceEvaluationRequest)

        scenarios = [
            (
                "procurement",
                procurement.run_procurement_coordinator,
                lambda: procurement_request,
                "app.agents.procurement._run_procurement_coordinator_impl",
            ),
            (
                "vendor-research",
                vendor_research.run_vendor_research,
                lambda: vendor_request,
                "app.agents.vendor_research._run_synthesis_sync",
            ),
            (
                "finance",
                finance.run_finance_agent,
                lambda: finance_request,
                "app.agents.finance._generate_finance_explanation",
            ),
            (
                "compliance",
                compliance.run_compliance_agent,
                lambda: compliance_request,
                "app.agents.compliance._generate_compliance_explanation",
            ),
        ]

        async def no_policy_search(*args, **kwargs):
            return []

        for agent_name, agent, request_factory, dependency in scenarios:
            for failure in (False, True):
                before = len(run_records)
                response_canary = canaries[2]
                failure_value = RuntimeError(canaries[3])
                success_value = (
                    SimpleNamespace(rationale=response_canary)
                    if agent is procurement.run_procurement_coordinator
                    else response_canary
                )
                with (
                    patch("app.core.tracing._get_client", return_value=fake_client),
                    patch("langsmith.run_trees.RunTree.post", capture("post")),
                    patch("langsmith.run_trees.RunTree.patch", capture("patch")),
                    patch("app.agents.finance.retrieve_finance_policy", side_effect=no_policy_search),
                    patch("app.agents.compliance.search_policy", side_effect=no_policy_search),
                    patch(
                        dependency,
                        **(
                            {"side_effect": failure_value}
                            if failure
                            else {"return_value": success_value}
                        ),
                    ),
                ):
                    async def call_agent():
                        result = agent(
                            request_factory(),
                            settings,
                            langsmith_extra={
                                "metadata": {"sensitive": canaries[3]},
                                "run_extra": {"sensitive": canaries[0]},
                            },
                        )
                        if hasattr(result, "__await__"):
                            await result

                    correlation_id = await through_middleware(agent_name, call_agent)

                new_records = run_records[before:]
                self.assertTrue(new_records, f"{agent_name} did not submit a LangSmith run")
                serialized = repr(new_records)
                for canary in canaries:
                    self.assertNotIn(canary, serialized)
                root_records = [record for record in new_records if record["name"] != "Request Understanding"]
                self.assertTrue(root_records)
                for record in root_records:
                    self.assertEqual(record["metadata"]["correlation_id"], correlation_id)
                    self.assertEqual(record["inputs"]["correlation_id"], correlation_id)
                    self.assertIsNone(record["error"])

    async def test_orchestrator_extraction_trace_filters_success_and_failure(self):
        from langsmith import Client

        from app.core.tracing import tracing_context
        from app.tools.orchestrator import RequestUnderstandingError, extract_request_details
        from app.services.llm_gateway import LLMGatewayError

        settings = Settings(
            _env_file=None,
            langsmith_tracing=True,
            langsmith_api_key="synthetic-test-key",
            langsmith_endpoint="https://example.test",
            langsmith_project="privacy-test",
        )
        fake_client = Client.__new__(Client)
        fake_client.otel_exporter = None
        canaries = (
            "PRIVATE_REQUEST_CANARY",
            "PRIVATE_EVIDENCE_CANARY",
            "PRIVATE_PROVIDER_RESPONSE_CANARY",
            "PRIVATE_API_KEY_CANARY",
        )

        for failure in (False, True):
            records = []

            def capture(run, *args, **kwargs):
                records.append(
                    {
                        "name": run.name,
                        "inputs": run.inputs,
                        "outputs": run.outputs,
                        "metadata": (run.extra or {}).get("metadata"),
                        "error": run.error,
                    }
                )

            gateway = SimpleNamespace(
                complete_text=AsyncMock(
                    side_effect=(
                        LLMGatewayError(canaries[3])
                        if failure
                        else (
                            '{"item_description":"'
                            + canaries[2]
                            + '","quantity":1,"budget_amount":null,"currency":null,'
                            '"specifications":[],"deadline":null}'
                        )
                    )
                )
            )
            response_messages = []

            async def send(message):
                response_messages.append(message)

            async def app(scope, receive, send_inner):
                with langsmith_trace_context(settings, "agent", "procurement"):
                    with patch("app.tools.orchestrator.get_llm_gateway", return_value=gateway):
                        try:
                            await extract_request_details(canaries[0], settings)
                        except RequestUnderstandingError:
                            pass
                    await send_inner(
                        {"type": "http.response.start", "status": 200, "headers": []}
                    )
                    await send_inner({"type": "http.response.body", "body": b"ok"})

            with (
                patch("app.core.tracing._get_client", return_value=fake_client),
                patch("langsmith.run_trees.RunTree.post", capture),
                patch("langsmith.run_trees.RunTree.patch", capture),
            ):
                await CorrelationIdMiddleware(app)(
                    {"type": "http", "method": "POST", "path": "/synthetic", "headers": []},
                    lambda: None,
                    send,
                )

            self.assertTrue(records)
            serialized = repr(records)
            for canary in canaries:
                self.assertNotIn(canary, serialized)
            correlation_id = dict(response_messages[0]["headers"])[
                b"x-correlation-id"
            ].decode("ascii")
            for record in records:
                self.assertEqual(record["metadata"]["correlation_id"], correlation_id)
                self.assertEqual(record["inputs"]["correlation_id"], correlation_id)
                self.assertIsNone(record["error"])

    async def test_decorated_function_without_correlation_does_not_create_a_run(self):
        from langsmith import Client

        from app.core.tracing import traceable, tracing_context

        fake_client = Client.__new__(Client)
        fake_client.otel_exporter = None
        posted = []

        @traceable(name="Uncorrelated Test")
        async def execute(request):
            return request

        with (
            patch("langsmith.run_trees.RunTree.post", lambda run, *a, **k: posted.append(run)),
            tracing_context(enabled=True, client=fake_client),
        ):
            await execute({"private": "PRIVATE_REQUEST_CANARY"})

        self.assertEqual(posted, [])


if __name__ == "__main__":
    unittest.main()
