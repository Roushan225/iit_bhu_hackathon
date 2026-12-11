import unittest
from datetime import date, timedelta

from app.core.config import Settings
from app.schemas.application import IntakeChatMessage, IntakeChatRequest, IntakeDraft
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
            return _Result(
                [
                    {
                        "sku": "SKU-IN-LAP-01",
                        "product_name": "Business Laptop",
                        "available_quantity": 0,
                        "reserved_quantity": 0,
                        "storage_location": "Bengaluru Central Stockroom",
                    }
                ]
            )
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
    def test_gathering_and_confirming_to_final_prompt(self):
        settings = Settings(gemini_api_key=None)
        conn = _FakeConnection()
        turn1 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[IntakeChatMessage(role="user", content="Need 10 Business Laptops 16GB RAM for Bengaluru")]
            ),
            settings,
        )
        self.assertEqual(turn1.stage, "gathering")
        self.assertEqual(turn1.draft.itemName, "Business Laptop")
        self.assertEqual(turn1.draft.quantity, 10)
        self.assertEqual(turn1.draft.deliveryLocation, "Bengaluru")
        self.assertEqual(turn1.db_context.active_vendors_count, 22)
        self.assertIn("estimatedUnitPrice", turn1.missing_fields)

        delivery_date = (date.today() + timedelta(days=15)).isoformat()
        turn2 = run_intake_chat(
            conn,
            IntakeChatRequest(
                messages=[
                    IntakeChatMessage(role="user", content="Need 10 Business Laptops 16GB RAM for Bengaluru"),
                    IntakeChatMessage(
                        role="user",
                        content=f"Budget ₹75000 per unit, department Product Engineering, my name is Aarav Sharma, delivery {delivery_date}",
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
