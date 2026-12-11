import unittest
from decimal import Decimal

from app.tools.split_optimizer import SplitCandidate, solve_split_procurement


def make_candidate(
    name: str,
    *,
    unit_price: str,
    stock: int,
    min_qty: int = 1,
    tax_rate: str = "0.18",
    shipping: str = "0",
    delivery_days: int = 5,
    reliability: str | None = "95.0",
) -> SplitCandidate:
    up = Decimal(unit_price)
    tr = Decimal(tax_rate)
    ship = Decimal(shipping)
    sub = (up * Decimal(stock)).quantize(Decimal("0.01"))
    tax = (sub * tr).quantize(Decimal("0.01"))
    return SplitCandidate(
        vendor_name=name,
        currency="INR",
        unit_price=up,
        tax_rate=tr,
        fixed_shipping=ship,
        max_stock=stock,
        min_order_qty=min_qty,
        quote_quantity=stock,
        exact_quote_total=(sub + tax + ship).quantize(Decimal("0.01")),
        exact_quote_subtotal=sub,
        exact_quote_tax=tax,
        delivery_days=delivery_days,
        reliability_percent=Decimal(reliability) if reliability is not None else None,
    )


class SplitOptimizerTests(unittest.TestCase):
    def test_splits_80_laptops_between_cheapest_available_vendors(self):
        # Vendor A: 50 units @ 50,000; Vendor C: 45 units @ 52,000; Vendor D: 60 units @ 58,000
        candidates = [
            make_candidate("Vendor A", unit_price="50000", stock=50, tax_rate="0", shipping="500"),
            make_candidate("Vendor C", unit_price="52000", stock=45, tax_rate="0", shipping="400"),
            make_candidate("Vendor D", unit_price="58000", stock=60, tax_rate="0", shipping="0"),
        ]
        plan = solve_split_procurement(candidates, requested_quantity=80)
        self.assertIsNotNone(plan)
        self.assertTrue(plan.is_split)
        self.assertEqual(plan.total_allocated_quantity, 80)
        allocs = {a.vendor_name: a.allocated_quantity for a in plan.allocations}
        # Optimal split: 50 from Vendor A + 30 from Vendor C = 2,500,500 + 1,560,400 = 4,060,900
        self.assertEqual(allocs, {"Vendor A": 50, "Vendor C": 30})
        self.assertEqual(plan.total_cost, Decimal("4060900.00"))

    def test_prefers_single_vendor_when_stock_covers_and_ties_on_cost(self):
        candidates = [
            make_candidate("Vendor A", unit_price="1000", stock=50, tax_rate="0", shipping="0"),
            make_candidate("Vendor B", unit_price="1000", stock=80, tax_rate="0", shipping="0"),
        ]
        plan = solve_split_procurement(candidates, requested_quantity=80)
        self.assertIsNotNone(plan)
        self.assertFalse(plan.is_split)
        self.assertEqual(len(plan.allocations), 1)
        self.assertEqual(plan.allocations[0].vendor_name, "Vendor B")
        self.assertEqual(plan.allocations[0].allocated_quantity, 80)

    def test_respects_moq_when_allocating_split(self):
        # Need 80: Vendor A has 70 stock (MOQ 1), Vendor B has 30 stock (MOQ 20)
        # Taking all 70 from A leaves 10 < MOQ 20 for B; solver must allocate 60 to A + 20 to B!
        candidates = [
            make_candidate("Vendor A", unit_price="1000", stock=70, min_qty=1, tax_rate="0"),
            make_candidate("Vendor B", unit_price="1200", stock=30, min_qty=20, tax_rate="0"),
        ]
        plan = solve_split_procurement(candidates, requested_quantity=80)
        self.assertIsNotNone(plan)
        self.assertTrue(plan.is_split)
        allocs = {a.vendor_name: a.allocated_quantity for a in plan.allocations}
        self.assertEqual(allocs, {"Vendor A": 60, "Vendor B": 20})

    def test_returns_none_when_combined_stock_or_budget_insufficient(self):
        candidates = [
            make_candidate("Vendor A", unit_price="1000", stock=40, tax_rate="0"),
            make_candidate("Vendor C", unit_price="1100", stock=30, tax_rate="0"),
        ]
        self.assertIsNone(solve_split_procurement(candidates, requested_quantity=80))

        candidates[1] = make_candidate("Vendor C", unit_price="1100", stock=50, tax_rate="0")
        self.assertIsNone(
            solve_split_procurement(
                candidates, requested_quantity=80, budget_remaining=Decimal("80000")
            )
        )


if __name__ == "__main__":
    unittest.main()
