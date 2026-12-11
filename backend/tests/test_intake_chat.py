import unittest
from datetime import date, timedelta
from unittest.mock import patch

from app.core.config import Settings
from app.schemas.application import IntakeChatMessage, IntakeChatRequest, IntakeDraft, PurchaseRequestInput
from app.services.intake_chat import _sanitize_llm_draft, run_intake_chat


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
            return _Result(["business laptop", "office monitor 27-inch", "usb-c 65w dock"])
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


if __name__ == "__main__":
    unittest.main()
