import io
import json
import unittest
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import app
from app.schemas.application import IntakeChatMessage, IntakeChatRequest, IntakeDraft, PurchaseRequestInput
from app.services.intake_chat import _call_gemini_intake, _sanitize_llm_draft, run_intake_chat


class _Result:
    def __init__(self, rows=None):
        self._rows = rows or []

    def scalars(self):
        return self

    def all(self):
        return self._rows

    def mappings(self):
        return self

    def first(self):
        return self._rows[0] if self._rows else None


class _FakeConnection:
    def execute(self, statement, params=None):
        sql = str(statement)
        if "SELECT DISTINCT item_key FROM public.supplier_offers" in sql:
            return _Result(["business laptop", "office monitor 27-inch", "usb-c 65w dock", "8-port managed switch"])
        if "FROM public.inventory_items" in sql:
            rows = [
                {
                    "sku": "SKU-IN-LAP-01",
                    "product_name": "Business Laptop",
                    "available_quantity": 0,
                    "reserved_quantity": 0,
                    "storage_location": "Bengaluru Central Stockroom",
                },
                {
                    "sku": "SKU-IN-MON-01",
                    "product_name": "Office Monitor 27-Inch",
                    "available_quantity": 0,
                    "reserved_quantity": 0,
                    "storage_location": "Bengaluru Central Stockroom",
                },
            ]
            return _Result([
                row for row in rows
                if row["product_name"].casefold() == params["name"].casefold()
                and (
                    params["city_like"].strip("%").casefold() in row["storage_location"].casefold()
                    or (params["alternate_city_like"] and params["alternate_city_like"].strip("%").casefold() in row["storage_location"].casefold())
                )
            ])
        if "count(*) AS total_offers" in sql:
            return _Result(
                [
                    {
                        "total_offers": 28,
                        "active_vendors": 22,
                        "min_price": 49000,
                        "max_price": 68000,
                    }
                ]
            )
        if "SELECT DISTINCT o.terms->>'specifications'" in sql:
            return _Result(["16GB RAM 512GB SSD Intel Core i5 14-inch FHD"])
        raise AssertionError(sql)


class IntakeChatTests(unittest.TestCase):
    def test_request_can_be_submitted_without_department_or_location(self):
        request = PurchaseRequestInput.model_validate({
            "title": "6 office monitors",
            "itemName": "Office Monitor 27-Inch",
            "category": "IT Infrastructure",
            "description": "Procure six QHD office monitors.",
            "quantity": 6,
            "estimatedUnitPrice": "16000",
            "requestedBy": "Aarav Sharma",
            "justification": "Required for planned work.",
            "requiredDeliveryDate": (date.today() + timedelta(days=15)).isoformat(),
        })
        self.assertEqual(request.department, "General")
        self.assertEqual(request.deliveryLocation, "")

    def test_mumbai_request_does_not_report_bengaluru_stock(self):
        response = run_intake_chat(
            _FakeConnection(),
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="Need 6 Office Monitor 27-inch QHD for Mumbai office.")]
            ),
            Settings(gemini_api_key=None),
        )
        self.assertEqual(response.draft.deliveryLocation, "Mumbai")
        self.assertEqual(response.draft.quantity, 6)
        self.assertIn("QHD", response.draft.specifications)
        self.assertEqual(response.db_context.inventory_checked_location, "Mumbai")
        self.assertIsNone(response.db_context.inventory_match)
        self.assertNotIn("Mumbai", response.reply)
        self.assertNotIn("Bengaluru", response.reply)
        self.assertNotIn("0 stock", response.reply)
        self.assertIn("estimatedUnitPrice", response.missing_fields)
        self.assertNotIn("department", response.missing_fields)
        self.assertIn("requestedBy", response.missing_fields)
        self.assertIn("requiredDeliveryDate", response.missing_fields)

    def test_model_cannot_fill_budget_or_department_from_catalogue(self):
        invented = IntakeDraft(
            itemName="Office Monitor 27-Inch",
            quantity=6,
            estimatedUnitPrice=14910,
            department="Workplace Operations",
            deliveryLocation="Mumbai",
        )
        with patch("app.services.intake_chat._call_gemini_intake", return_value=(invented, "Bengaluru has 0 stock.")):
            response = run_intake_chat(
                _FakeConnection(),
                IntakeChatRequest(
                    messages=[IntakeChatMessage(role="user", content="Need 6 Office Monitor 27-inch QHD for Mumbai office.")]
                ),
                Settings(gemini_api_key=None),
            )
        self.assertIsNone(response.draft.estimatedUnitPrice)
        self.assertEqual(response.draft.department, "")
        self.assertIn("estimatedUnitPrice", response.missing_fields)
        self.assertNotIn("department", response.missing_fields)
        self.assertNotIn("Bengaluru", response.reply)

    def test_gathering_and_confirming_to_final_prompt(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        turn1 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="Need 10 Business Laptops 16GB RAM")]
            ),
            settings,
        )
        self.assertEqual(turn1.stage, "gathering")
        self.assertEqual(turn1.draft.itemName, "Business Laptop")
        self.assertEqual(turn1.draft.quantity, 10)
        self.assertEqual(turn1.draft.deliveryLocation, "")
        self.assertEqual(turn1.db_context.active_vendors_count, 22)
        self.assertIn("estimatedUnitPrice", turn1.missing_fields)

        delivery_date = (date.today() + timedelta(days=15)).isoformat()
        turn2 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[
                    IntakeChatMessage(role="user", content="Need 10 Business Laptops 16GB RAM"),
                    IntakeChatMessage(
                        role="user",
                        content=f"Budget ₹75000 per unit, my name is Aarav Sharma, delivery {delivery_date}",
                    ),
                ],
                draft=turn1.draft,
            ),
            settings,
        )
        self.assertEqual(turn2.stage, "confirming")
        self.assertTrue(turn2.ready_to_submit)
        self.assertIsNotNone(turn2.final_prompt)
        self.assertIn("Business Laptop", turn2.final_prompt)
        self.assertIn("22 active Indian suppliers", turn2.final_prompt)
        self.assertNotIn("department", turn2.reply.casefold())
        self.assertNotIn("deliverable to", turn2.final_prompt)

        turn3 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="confirm")],
                draft=turn2.draft,
            ),
            settings,
        )
        self.assertEqual(turn3.stage, "confirmed")
        self.assertTrue(turn3.ready_to_submit)
        self.assertIsNotNone(turn3.final_prompt)

    def test_llm_null_and_formatted_patch_preserves_existing_draft(self):
        base = IntakeDraft(
            itemName="Business Laptop",
            quantity=10,
            department="Product Engineering",
        )
        updated = _sanitize_llm_draft(
            base,
            {
                "itemName": None,
                "quantity": None,
                "estimatedUnitPrice": "₹75,000",
                "requiredDeliveryDate": "30-12-2026",
                "specifications": "16GB RAM, 512GB SSD",
                "requestedBy": "Aarav Sharma",
                "deliveryLocation": None,
            },
        )
        self.assertEqual(updated.itemName, "Business Laptop")
        self.assertEqual(updated.quantity, 10)
        self.assertEqual(updated.department, "Product Engineering")
        self.assertEqual(str(updated.estimatedUnitPrice), "75000")
        self.assertEqual(updated.requiredDeliveryDate, date(2026, 12, 30))
        self.assertEqual(updated.specifications, ["16GB RAM", "512GB SSD"])

    def test_switches_plural_and_spoken_transcript_extraction(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        turn1 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="I am looking for 4 managed switches")]
            ),
            settings,
        )
        self.assertEqual(turn1.draft.itemName, "8-Port Managed Switch")
        self.assertEqual(turn1.draft.quantity, 4)
        self.assertEqual(turn1.draft.requestedBy, "")

        turn2 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[
                    IntakeChatMessage(
                        role="user",
                        content="My name is Aarav Sharma delivery in 15 days budget is 75k",
                    )
                ],
                draft=turn1.draft,
            ),
            settings,
        )
        self.assertEqual(turn2.draft.requestedBy, "Aarav Sharma")
        self.assertEqual(turn2.draft.requiredDeliveryDate, date.today() + timedelta(days=15))
        self.assertEqual(str(turn2.draft.estimatedUnitPrice), "75000")

    def test_currency_not_flipped_by_monitors_and_handles_text_dates(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        res = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[
                    IntakeChatMessage(
                        role="user",
                        content="Need 6 office monitors USD 250 per unit delivery 30 Dec 2026 my name is Priya Nair",
                    )
                ]
            ),
            settings,
        )
        self.assertEqual(res.draft.currency, "USD")
        self.assertEqual(res.draft.requiredDeliveryDate, date(2026, 12, 30))
        self.assertEqual(res.draft.requestedBy, "Priya Nair")
        self.assertEqual(str(res.draft.estimatedUnitPrice), "250")

    def test_sanitize_llm_draft_guards_against_invalid_types_and_bounds(self):
        base = IntakeDraft(itemName="Business Laptop", quantity=10)
        updated = _sanitize_llm_draft(
            base,
            {
                "quantity": True,
                "estimatedUnitPrice": "1234.567",
                "requestedBy": "A" * 250,
            },
        )
        self.assertEqual(updated.quantity, 10)
        self.assertEqual(str(updated.estimatedUnitPrice), "1234.57")
        self.assertEqual(len(updated.requestedBy), 200)

    def test_call_gemini_intake_handles_non_dict_and_fenced_json(self):
        class _FakeResp(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        bad_payload = json.dumps(
            {"candidates": [{"content": {"parts": [{"text": '["not", "a", "dict"]'}]}}]}
        ).encode("utf-8")
        fenced_payload = json.dumps(
            {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": '```json\n{"draft":{"itemName":"Business Laptop","quantity":2},"reply":"ok"}\n```'
                                }
                            ]
                        }
                    }
                ]
            }
        ).encode("utf-8")
        settings = Settings(gemini_api_key="synthetic-test-key")
        draft = IntakeDraft()
        ctx = run_intake_chat(_FakeConnection(), IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="hi")]), Settings(gemini_api_key=None)).db_context

        with patch("app.services.intake_chat.urlopen", return_value=_FakeResp(bad_payload)):
            self.assertIsNone(_call_gemini_intake([{"role": "user", "content": "hi"}], draft, ctx, None, settings))

        with patch("app.services.intake_chat.urlopen", return_value=_FakeResp(fenced_payload)):
            res = _call_gemini_intake([{"role": "user", "content": "2 laptops"}], draft, ctx, None, settings)
            self.assertIsNotNone(res)
            self.assertEqual(res[0].quantity, 2)

    def test_intake_chat_route_maps_validation_to_422_and_db_to_503(self):
        with TestClient(app) as client:
            with patch("app.api.routes.procurement.get_engine", side_effect=RuntimeError("DATABASE_URL is not configured")):
                r503 = client.post(
                    "/api/agents/procurement/intake-chat",
                    json={"messages": [{"role": "user", "content": "Need 2 laptops"}]},
                )
            self.assertEqual(r503.status_code, 503)

            with (
                patch("app.api.routes.procurement.get_engine") as engine,
                patch("app.api.routes.procurement.run_intake_chat", side_effect=ValueError("invalid")),
            ):
                engine.return_value.connect.return_value.__enter__.return_value = _FakeConnection()
                r422 = client.post(
                    "/api/agents/procurement/intake-chat",
                    json={"messages": [{"role": "user", "content": "Need 2 laptops"}]},
                )
            self.assertEqual(r422.status_code, 422)

    def test_multi_turn_asks_concise_related_questions_and_calculates_total(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()

        t1 = run_intake_chat(
            conn,
            IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="Need 10 Business Laptops 16GB RAM")]),
            settings,
        )
        self.assertEqual(t1.stage, "gathering")
        self.assertNotIn("estimatedUnitPrice", t1.reply)
        self.assertNotIn("requiredDeliveryDate", t1.reply)
        self.assertIn("budget", t1.reply.casefold())
        self.assertNotIn("requester", t1.reply.casefold())
        self.assertTrue(any("Delivery" in chip for chip in t1.quick_replies))

        t2 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[
                    IntakeChatMessage(role="user", content="Need 10 Business Laptops 16GB RAM"),
                    IntakeChatMessage(role="user", content="Target budget ₹72000 per unit, delivery in 20 days"),
                ],
                draft=t1.draft,
            ),
            settings,
        )
        self.assertEqual(t2.stage, "gathering")
        self.assertEqual(t2.estimated_total, Decimal("720000.00"))
        self.assertEqual(t2.draft.itemName, "Business Laptop")
        self.assertEqual(t2.draft.quantity, 10)
        self.assertIn("requester", t2.reply.casefold())

        t3 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="My name is Aarav Sharma")],
                draft=t2.draft,
            ),
            settings,
        )
        self.assertEqual(t3.stage, "confirming")
        self.assertTrue(t3.ready_to_submit)
        self.assertEqual(t3.estimated_total, Decimal("720000.00"))
        self.assertIn("Confirm & launch", t3.quick_replies)

    def test_user_corrections_update_existing_draft_cleanly(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        initial_draft = IntakeDraft(
            itemName="Business Laptop",
            category="IT Infrastructure",
            quantity=10,
            estimatedUnitPrice=Decimal("75000"),
            requiredDeliveryDate=date.today() + timedelta(days=25),
            requestedBy="Aarav Sharma",
        )

        c1 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="change quantity to 15 and update budget to 60000")],
                draft=initial_draft,
            ),
            settings,
        )
        self.assertEqual(c1.draft.quantity, 15)
        self.assertEqual(c1.draft.estimatedUnitPrice, Decimal("60000"))
        self.assertEqual(c1.estimated_total, Decimal("900000.00"))
        self.assertEqual(c1.draft.requestedBy, "Aarav Sharma")
        self.assertEqual(c1.stage, "confirming")

        c2 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="change item to USB-C 65W Dock, need delivery in 12 days")],
                draft=c1.draft,
            ),
            settings,
        )
        self.assertEqual(c2.draft.itemName, "Usb-C 65W Dock")
        self.assertEqual(c2.draft.requiredDeliveryDate, date.today() + timedelta(days=12))
        self.assertEqual(c2.draft.quantity, 15)
        self.assertTrue(c2.draft.title.startswith("15x "))

    def test_ambiguous_catalogue_match_triggers_clarification(self):
        class _AmbiguousConn(_FakeConnection):
            def execute(self, statement, params=None):
                sql = str(statement)
                if "SELECT DISTINCT item_key FROM public.supplier_offers" in sql:
                    return _Result(["office monitor 27-inch", "studio monitor 32-inch", "business laptop"])
                return super().execute(statement, params)

        settings = Settings(gemini_api_key=None)
        conn = _AmbiguousConn()
        turn1 = run_intake_chat(
            conn,
            IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="Need 5 monitors")]),
            settings,
        )
        self.assertTrue(turn1.clarification_needed)
        self.assertEqual(turn1.draft.quantity, 5)
        self.assertEqual(turn1.draft.itemName, "")
        self.assertEqual(turn1.ambiguous_items, ["Office Monitor 27-Inch", "Studio Monitor 32-Inch"])
        self.assertEqual(turn1.quick_replies, ["Office Monitor 27-Inch", "Studio Monitor 32-Inch"])

        turn2 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="Office Monitor 27-Inch")],
                draft=turn1.draft,
            ),
            settings,
        )
        self.assertFalse(turn2.clarification_needed)
        self.assertEqual(turn2.draft.itemName, "Office Monitor 27-Inch")
        self.assertEqual(turn2.draft.quantity, 5)

    def test_invalid_values_report_friendly_issues_without_mutating_valid_draft(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        valid_draft = IntakeDraft(
            itemName="Business Laptop",
            quantity=8,
            estimatedUnitPrice=Decimal("70000"),
            requiredDeliveryDate=date.today() + timedelta(days=15),
        )

        res = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[
                    IntakeChatMessage(
                        role="user",
                        content="change quantity to -5, budget 0, delivery 2020-01-10",
                    )
                ],
                draft=valid_draft,
            ),
            settings,
        )
        self.assertEqual(res.stage, "gathering")
        self.assertEqual(res.draft.quantity, 8)
        self.assertEqual(res.draft.estimatedUnitPrice, Decimal("70000"))
        self.assertEqual(res.draft.requiredDeliveryDate, valid_draft.requiredDeliveryDate)
        self.assertTrue(any("Quantity" in issue for issue in res.validation_issues))
        self.assertTrue(any("budget" in issue.casefold() for issue in res.validation_issues))
        self.assertTrue(any("past" in issue.casefold() for issue in res.validation_issues))

    def test_safe_gemini_conversational_reply_preserved_while_unsafe_rejected(self):
        settings = Settings(gemini_api_key="synthetic-key")
        conn = _FakeConnection()
        extracted = IntakeDraft(itemName="Business Laptop", quantity=4)

        with patch(
            "app.services.intake_chat._call_gemini_intake",
            return_value=(extracted, "Got it — 4 Business Laptops. What target unit budget and delivery date work for you?"),
        ):
            safe_res = run_intake_chat(
                conn,
                IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="Need 4 laptops")]),
                settings,
            )
        self.assertEqual(
            safe_res.reply,
            "Got it — 4 Business Laptops. What target unit budget and delivery date work for you?",
        )

        with patch(
            "app.services.intake_chat._call_gemini_intake",
            return_value=(extracted, "Please provide estimatedUnitPrice and requestedBy."),
        ):
            guarded_res = run_intake_chat(
                conn,
                IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="Need 4 laptops")]),
                settings,
            )
        self.assertNotIn("estimatedUnitPrice", guarded_res.reply)
        self.assertNotIn("requestedBy", guarded_res.reply)

    def test_intake_chat_stream_emits_structured_quick_replies_and_total(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        delivery_date = (date.today() + timedelta(days=14)).isoformat()
        with TestClient(app) as client:
            with (
                patch("app.api.routes.procurement.get_engine") as engine,
                patch("app.api.routes.procurement.get_settings", return_value=settings),
            ):
                engine.return_value.connect.return_value.__enter__.return_value = conn
                response = client.post(
                    "/api/agents/procurement/intake-chat-stream",
                    json={
                        "messages": [
                            {
                                "role": "user",
                                "content": f"Need 5 Business Laptops budget 60000 per unit delivery {delivery_date} requested by Priya Nair",
                            }
                        ]
                    },
                )
        self.assertEqual(response.status_code, 200)
        events = [
            json.loads(line[len("data: "):])
            for line in response.text.splitlines()
            if line.startswith("data: ")
        ]
        event_types = [e["type"] for e in events]
        self.assertIn("status", event_types)
        self.assertIn("db_context", event_types)
        self.assertIn("delta", event_types)
        self.assertIn("complete", event_types)
        complete_payload = next(e["response"] for e in events if e["type"] == "complete")
        self.assertEqual(complete_payload["stage"], "confirming")
        self.assertEqual(complete_payload["estimated_total"], "300000.00")
        self.assertIn("Confirm & launch", complete_payload["quick_replies"])

    def test_generic_questions_skip_llm_wait_and_respond_immediately(self):
        settings = Settings(gemini_api_key="synthetic-key")
        conn = _FakeConnection()

        with patch("app.services.intake_chat._call_gemini_intake") as mock_gemini:
            greet = run_intake_chat(
                conn,
                IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="hi")]),
                settings,
            )
            help_res = run_intake_chat(
                conn,
                IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="how does this work?")]),
                settings,
            )
            browse_res = run_intake_chat(
                conn,
                IntakeChatRequest(messages=[IntakeChatMessage(role="user", content="what items are available?")]),
                settings,
            )
            mock_gemini.assert_not_called()

        self.assertIn("ProcurePilot", greet.reply)
        self.assertTrue(len(greet.quick_replies) >= 3)
        self.assertIn("summary", help_res.reply.casefold())
        self.assertIn("Business Laptop", browse_res.quick_replies)


if __name__ == "__main__":
    unittest.main()
