import asyncio
import unittest
from datetime import date
from decimal import Decimal

from langsmith.run_helpers import tracing_context
from pydantic import ValidationError

from app.agents.procurement import run_procurement_coordinator
from app.core.config import Settings
from app.guardrails.policy import (
    ProcurementProposal,
    RecordedApproval,
    quote_for_review,
    validate_procurement_proposal,
)
from app.guardrails.results import Reason, Status
from app.schemas.compliance import ApprovalRequirement
from app.schemas.procurement import ProcurementEvaluationRequest
from app.schemas.vendor_research import ResearchQuote


class ProcurementPolicyTests(unittest.TestCase):
    def setUp(self):
        self.request = ProcurementEvaluationRequest(
            purchase_request_id="PR-FIXTURE",
            request_details={"item_description": "USB cable", "quantity": 2, "currency": "USD"},
            assessment_date=date(2030, 1, 1),
            budget={"currency": "USD", "allocated_amount": 25, "committed_amount": 5},
            inventory_snapshot={
                "item_description": "USB cable", "on_hand_quantity": 0,
                "reserved_quantity": 0, "evidence_reference": "fixture-stock",
            },
            quotes=[{
                "vendor_name": "Fixture A", "currency": "USD",
                "line_items": [{"description": "USB cable", "quantity": 2, "unit_price": 10, "stated_line_total": 20}],
                "stated_total": 20,
                "payment_terms": "Net 30", "quote_valid_until": "2030-01-01",
                "quote_evidence_reference": "fixture-quote",
            }],
            vendor_records=[{
                "vendor_name": "Fixture A", "status": "active",
                "status_evidence_reference": "fixture-vendor",
            }],
            compliance_requirements={"policy_reference": "fixture-policy"},
        )
        self.terms = {
            "purchase_request_id": "PR-FIXTURE", "vendor_name": "Fixture A",
            "amount": Decimal("20"), "currency": "USD",
        }
        self.recommend = ProcurementProposal(action="recommend_vendor", **self.terms)

    def evaluate(self, request=None):
        with tracing_context(enabled=False):
            report = asyncio.run(run_procurement_coordinator(request or self.request, Settings(_env_file=None)))
        return report.model_copy(update={"workflow_run_id": "run-1"})

    def codes(self, proposal, request=None, report=None, approval=None):
        request = request or self.request
        result = validate_procurement_proposal(
            proposal, request, report or self.evaluate(request), approval=approval,
        )
        return {finding.code for finding in result.findings}

    def test_allows_boundary_budget_and_quote_expiring_today(self):
        result = validate_procurement_proposal(self.recommend, self.request, self.evaluate())
        self.assertEqual(result.status, Status.ALLOW)

    def test_over_budget_and_changed_terms(self):
        proposal = self.recommend.model_copy(update={"amount": Decimal("20.01")})
        self.assertEqual(self.codes(proposal), {Reason.OVER_BUDGET, Reason.DETERMINISTIC_MISMATCH})
        self.request.budget.committed_amount = Decimal("5.01")
        self.assertIn(Reason.OVER_BUDGET, self.codes(self.recommend))
        self.request.budget = None
        self.assertIn(Reason.BUDGET_UNVERIFIED, self.codes(self.recommend))

    def test_mixed_currencies_and_duplicate_quotes(self):
        other = ResearchQuote.model_validate({
            **self.request.quotes[0].model_dump(), "vendor_name": "Fixture B", "currency": "EUR",
        })
        self.request.quotes.append(other)
        self.assertIn(Reason.CURRENCY_MISMATCH, self.codes(self.recommend))
        self.request.quotes.pop()
        report = self.evaluate()
        self.request.quotes.append(self.request.quotes[0])
        self.assertIn(Reason.VENDOR_INELIGIBLE, self.codes(self.recommend, report=report))

    def test_expired_quote_and_ineligible_vendor(self):
        self.request.assessment_date = date(2030, 1, 2)
        self.request.vendor_records[0].status = "suspended"
        self.assertTrue({
            Reason.QUOTE_EXPIRED, Reason.VENDOR_INELIGIBLE, Reason.COMPLIANCE_FAILED,
        }.issubset(self.codes(self.recommend)))

    def test_compliance_threshold_is_checked_against_quote_total(self):
        reviewed = self.evaluate()
        self.request.purchase_amount = Decimal("1")
        self.request.compliance_requirements.approval_requirement = ApprovalRequirement(
            amount_threshold=20, required_role="fixture manager",
        )
        report = self.evaluate()
        self.assertIsNone(report.recommended_vendor)
        self.assertEqual(report.workflow_status, "specialists_complete")
        self.assertIn(Reason.COMPLIANCE_FAILED, self.codes(self.recommend, report=reviewed))

    def test_rejects_mismatched_vendor_and_request(self):
        report = self.evaluate()
        for update in ({"vendor_name": "Fixture B"}, {"purchase_request_id": "PR-OTHER"}):
            proposal = self.recommend.model_copy(update=update)
            self.assertIn(Reason.DETERMINISTIC_MISMATCH, self.codes(proposal, report=report))
        with self.assertRaises(ValidationError):
            ProcurementProposal(action="recommend_vendor", **self.terms, approved=True)

    def test_purchase_order_only_with_matching_authoritative_approval(self):
        report = self.evaluate()
        proposal = ProcurementProposal(action="create_mock_purchase_order", **self.terms)
        approval = RecordedApproval(
            reviewed_workflow_id="run-1", status="approved",
            reviewed_quote=quote_for_review(self.request, self.terms["vendor_name"]), **self.terms,
        )
        self.assertEqual(self.codes(proposal, report=report), {Reason.APPROVAL_REQUIRED})
        for status in ("rejected", "pending"):
            self.assertEqual(self.codes(
                proposal, report=report, approval=approval.model_copy(update={"status": status}),
            ), {Reason.APPROVAL_REQUIRED})
        for update in (
            {"reviewed_workflow_id": "run-stale"}, {"amount": Decimal("19")},
            {"currency": "EUR"}, {"vendor_name": "Fixture B"}, {"purchase_request_id": "PR-OTHER"},
        ):
            self.assertEqual(self.codes(
                proposal, report=report, approval=approval.model_copy(update=update),
            ), {Reason.APPROVAL_MISMATCH})
        self.assertEqual(self.codes(proposal, report=report, approval=approval), set())

    def test_approved_terms_do_not_override_current_inventory_or_quote_scope(self):
        report = self.evaluate()
        order = ProcurementProposal(action="create_mock_purchase_order", **self.terms)
        approval = RecordedApproval(
            reviewed_workflow_id="run-1", status="approved",
            reviewed_quote=quote_for_review(self.request, self.terms["vendor_name"]), **self.terms,
        )

        current = self.request.model_copy(deep=True)
        current.inventory_snapshot.on_hand_quantity = 1
        self.assertIn(Reason.DETERMINISTIC_MISMATCH, self.codes(order, current, report, approval))

        current = self.request.model_copy(deep=True)
        current.quotes[0].line_items[0].description = "AC power cable"
        self.assertIn(Reason.VENDOR_INELIGIBLE, self.codes(order, current, report, approval))

        current = self.request.model_copy(deep=True)
        current.human_approval = "rejected"
        self.assertIn(Reason.DETERMINISTIC_MISMATCH, self.codes(order, current, report, approval))

    def test_approval_rejects_changes_to_material_quote_terms_at_the_same_price(self):
        report = self.evaluate()
        order = ProcurementProposal(action="create_mock_purchase_order", **self.terms)
        approval = RecordedApproval(
            reviewed_workflow_id="run-1", status="approved",
            reviewed_quote=quote_for_review(self.request, self.terms["vendor_name"]), **self.terms,
        )

        for change in (
            {"payment_terms": "Prepayment"},
            {"delivery_days": 12},
            {"quote_evidence_reference": "replacement-quote"},
            {"quote_valid_until": date(2030, 1, 2)},
        ):
            with self.subTest(change=change):
                current = self.request.model_copy(deep=True)
                current.quotes[0] = current.quotes[0].model_copy(update=change)
                self.assertIn(Reason.APPROVAL_MISMATCH, self.codes(order, current, report, approval))

        current = self.request.model_copy(deep=True)
        current.vendor_records[0].warranty_months = 12
        current.vendor_records[0].warranty_evidence_reference = "warranty-record"
        self.assertIn(Reason.APPROVAL_MISMATCH, self.codes(order, current, report, approval))
