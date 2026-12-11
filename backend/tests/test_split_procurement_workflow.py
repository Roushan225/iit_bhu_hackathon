import asyncio
from datetime import date
from decimal import Decimal
import unittest

from langsmith.run_helpers import tracing_context

from app.agents.procurement import run_procurement_coordinator
from app.core.config import Settings
from app.guardrails.policy import ProcurementProposal, validate_procurement_proposal
from app.guardrails.results import Reason, Status
from app.schemas.procurement import ProcurementEvaluationRequest
from app.schemas.sourcing import Candidate, OfferTerms
from app.services.sourcing import inspect_candidate, quote_values
from app.tools.vendor_research import compare_quote_scope


class SplitProcurementWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.request = ProcurementEvaluationRequest(
            purchase_request_id="PR-SPLIT-80",
            request_details={
                "item_description": "Business Laptop",
                "quantity": 80,
                "currency": "INR",
                "budget_amount": Decimal("5200000.00"),
                "specifications": ["16GB RAM", "512GB SSD"],
            },
            assessment_date=date(2030, 1, 15),
            purchase_amount=Decimal("4800000.00"),
            currency="INR",
            budget={
                "currency": "INR",
                "allocated_amount": Decimal("5200000.00"),
                "committed_amount": Decimal("0.00"),
            },
            inventory_snapshot={
                "item_description": "Business Laptop",
                "on_hand_quantity": 0,
                "reserved_quantity": 0,
                "evidence_reference": "inv-warehouse-main",
            },
            quotes=[
                {
                    "vendor_name": "Vendor A",
                    "currency": "INR",
                    "line_items": [
                        {
                            "description": "Business Laptop 16GB RAM 512GB SSD",
                            "quantity": 50,
                            "unit_price": Decimal("50000.00"),
                            "stated_line_total": Decimal("2500000.00"),
                        }
                    ],
                    "tax_amount": Decimal("450000.00"),
                    "shipping_amount": Decimal("1000.00"),
                    "stated_total": Decimal("2951000.00"),
                    "available_stock": 50,
                    "min_order_qty": 10,
                    "payment_terms": "Net 30",
                    "quote_valid_until": date(2030, 2, 15),
                    "quote_evidence_reference": "quote-vendor-a",
                    "delivery_days": 5,
                    "delivery_evidence_reference": "quote-vendor-a",
                    "warranty_months": 24,
                    "warranty_evidence_reference": "quote-vendor-a",
                },
                {
                    "vendor_name": "Vendor B",
                    "currency": "INR",
                    "line_items": [
                        {
                            "description": "Business Laptop 16GB RAM 512GB SSD",
                            "quantity": 80,
                            "unit_price": Decimal("48000.00"),
                            "stated_line_total": Decimal("3840000.00"),
                        }
                    ],
                    "tax_amount": Decimal("691200.00"),
                    "shipping_amount": Decimal("1500.00"),
                    "stated_total": Decimal("4532700.00"),
                    "available_stock": 100,
                    "min_order_qty": 10,
                    "payment_terms": "Net 30",
                    "quote_valid_until": date(2030, 2, 15),
                    "quote_evidence_reference": "quote-vendor-b",
                    "delivery_days": 4,
                    "delivery_evidence_reference": "quote-vendor-b",
                    "warranty_months": 24,
                    "warranty_evidence_reference": "quote-vendor-b",
                },
                {
                    "vendor_name": "Vendor C",
                    "currency": "INR",
                    "line_items": [
                        {
                            "description": "Business Laptop 16GB RAM 512GB SSD",
                            "quantity": 45,
                            "unit_price": Decimal("52000.00"),
                            "stated_line_total": Decimal("2340000.00"),
                        }
                    ],
                    "tax_amount": Decimal("421200.00"),
                    "shipping_amount": Decimal("1200.00"),
                    "stated_total": Decimal("2762400.00"),
                    "available_stock": 45,
                    "min_order_qty": 5,
                    "payment_terms": "Net 30",
                    "quote_valid_until": date(2030, 2, 15),
                    "quote_evidence_reference": "quote-vendor-c",
                    "delivery_days": 6,
                    "delivery_evidence_reference": "quote-vendor-c",
                    "warranty_months": 24,
                    "warranty_evidence_reference": "quote-vendor-c",
                },
            ],
            vendor_records=[
                {
                    "vendor_name": "Vendor A",
                    "status": "active",
                    "status_evidence_reference": "vendor-record:vendor-a",
                },
                {
                    "vendor_name": "Vendor B",
                    "status": "suspended",
                    "status_evidence_reference": "vendor-record:vendor-b",
                },
                {
                    "vendor_name": "Vendor C",
                    "status": "active",
                    "status_evidence_reference": "vendor-record:vendor-c",
                },
            ],
            compliance_requirements={"policy_reference": "CORP-IT-2030"},
        )

    def test_splits_80_laptops_between_vendor_a_and_c_while_explaining_vendor_b_exclusion(self):
        with tracing_context(enabled=False):
            report = asyncio.run(
                run_procurement_coordinator(self.request, Settings(_env_file=None))
            )

        self.assertEqual(report.workflow_status, "awaiting_human_approval")
        self.assertEqual(report.recommendation_status, "provisional_for_human_review")
        self.assertIsNotNone(report.split_plan)
        self.assertTrue(report.split_plan.is_split)
        self.assertEqual(report.split_plan.total_requested_quantity, 80)
        self.assertEqual(report.split_plan.total_allocated_quantity, 80)
        self.assertEqual(report.split_plan.unallocated_quantity, 0)

        qty_by_vendor = {
            alloc.vendor_name: alloc.allocated_quantity for alloc in report.split_plan.allocations
        }
        self.assertEqual(qty_by_vendor, {"Vendor A": 50, "Vendor C": 30})
        self.assertNotIn("Vendor B", qty_by_vendor)

        self.assertEqual(len(report.excluded_vendors), 1)
        excluded = report.excluded_vendors[0]
        self.assertEqual(excluded.vendor_name, "Vendor B")
        self.assertEqual(excluded.stage, "compliance")
        self.assertIn("suspended", excluded.reason.casefold())
        self.assertIn("vendor-record:vendor-b", excluded.evidence_references)

        decisions = {d.vendor_name: d for d in report.compliance.vendor_decisions}
        self.assertEqual(decisions["Vendor A"].decision, "approved")
        self.assertEqual(decisions["Vendor C"].decision, "approved")
        self.assertEqual(decisions["Vendor B"].decision, "rejected")
        self.assertTrue(decisions["Vendor B"].failed_checks)
        self.assertIn("vendor-record:vendor-b", decisions["Vendor B"].evidence_references)

        proposal = ProcurementProposal(
            action="recommend_vendor",
            purchase_request_id="PR-SPLIT-80",
            vendor_name=report.recommended_vendor,
            amount=report.split_plan.total_cost,
            currency=report.split_plan.currency,
        )
        decision = validate_procurement_proposal(proposal, self.request, report)
        self.assertEqual(decision.status, Status.ALLOW)

        tampered = proposal.model_copy(update={"amount": report.split_plan.total_cost + Decimal("1.00")})
        blocked = validate_procurement_proposal(tampered, self.request, report)
        self.assertEqual(blocked.status, Status.BLOCK)
        self.assertIn(Reason.DETERMINISTIC_MISMATCH, {f.code for f in blocked.findings})

    def test_sourcing_partial_stock_candidate_and_quote_scope(self):
        offer = Candidate(
            key="offer-a",
            vendor_id="V-A",
            vendor_name="Vendor A",
            item="Business Laptop",
            verified=True,
            terms=OfferTerms(
                pricingMode="per_unit",
                unitPrice=Decimal("50000"),
                stock=50,
                minQuantity=10,
                taxRatePercent=Decimal("18"),
                shipping=Decimal("1000"),
                deliveryDays=5,
                validUntil=date(2030, 2, 15),
                currency="INR",
                paymentTerms="Net 30",
                specifications="16GB RAM, 512GB SSD",
                location="Pan-India",
                warrantyMonths=24,
                source="offer:vendor-a",
            ),
        )
        req = {
            "requiredDeliveryDate": "2030-01-30",
            "currency": "INR",
            "deliveryLocation": "Bengaluru",
            "specifications": ["16GB RAM"],
        }
        self.assertFalse(inspect_candidate(offer, req, 80, date(2030, 1, 15)))
        self.assertTrue(
            inspect_candidate(offer, req, 80, date(2030, 1, 15), allow_partial_stock=True)
        )
        payload = quote_values(offer, requested_quantity=80)
        self.assertEqual(payload["available_stock"], 50)
        self.assertEqual(payload["min_order_qty"], 10)
        self.assertEqual(payload["line_items"][0]["quantity"], 50)
        self.assertEqual(payload["stated_total"], Decimal("2951000.00"))

        from app.schemas.vendor_research import ResearchQuote

        rq = ResearchQuote.model_validate(payload)
        self.assertEqual(compare_quote_scope(rq, "Business Laptop", 80), [])


if __name__ == "__main__":
    unittest.main()
