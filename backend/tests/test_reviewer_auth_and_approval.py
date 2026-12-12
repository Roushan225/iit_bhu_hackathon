from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import app
from app.schemas.application import ReviewerDecisionInput, WorkflowApprovalInput
from app.schemas.auth import RegisterReviewerRequest
from app.schemas.procurement import ProcurementEvaluationRequest
from app.services.auth_service import (
    authenticate_reviewer,
    hash_password,
    register_reviewer,
    resolve_reviewer_session,
    revoke_reviewer_session,
    verify_password,
)
from app.services.procurement_app import evaluate_saved, review_saved_workflow


class _Result:
    def __init__(self, row=None, scalar=None):
        self._row = row
        self._scalar = scalar

    def scalar_one(self):
        return self._scalar

    def mappings(self):
        return self

    def first(self):
        return self._row


class _FakeAuthConnection:
    def __init__(self):
        self.reviewers: dict[str, dict] = {}
        self.sessions: dict[str, dict] = {}
        self.requests: dict[str, dict] = {}
        self.workflows: list[dict] = []
        self.approvals: dict[str, dict] = {}

    def execute(self, statement, params=None):
        sql = " ".join(str(statement).split())
        params = params or {}

        if "SELECT COUNT(*) FROM public.procurement_reviewers" in sql:
            return _Result(scalar=len(self.reviewers))

        if "SELECT 1 FROM public.procurement_reviewers WHERE lower(email)=:email" in sql:
            hit = next(
                ({"1": 1} for r in self.reviewers.values() if r["email"].casefold() == params["email"]),
                None,
            )
            return _Result(row=hit)

        if "INSERT INTO public.procurement_reviewers" in sql:
            self.reviewers[params["id"]] = {
                "reviewer_id": params["id"],
                "email": params["email"],
                "full_name": params["name"],
                "role": params["role"],
                "password_hash": params["password_hash"],
                "is_active": True,
            }
            return _Result()

        if "FROM public.procurement_reviewers WHERE lower(email)=:email" in sql:
            hit = next(
                (r for r in self.reviewers.values() if r["email"].casefold() == params["email"]),
                None,
            )
            return _Result(row=hit)

        if "INSERT INTO public.reviewer_sessions" in sql:
            self.sessions[params["token_hash"]] = {
                "token_hash": params["token_hash"],
                "reviewer_id": params["reviewer_id"],
                "expires_at": params["expires_at"],
                "revoked_at": None,
            }
            return _Result()

        if "FROM public.reviewer_sessions s JOIN public.procurement_reviewers r" in sql:
            sess = self.sessions.get(params["token_hash"])
            if (
                sess is None
                or sess["revoked_at"] is not None
                or sess["expires_at"] <= datetime.now(timezone.utc)
            ):
                return _Result(row=None)
            rev = self.reviewers.get(sess["reviewer_id"])
            if rev is None or not rev["is_active"]:
                return _Result(row=None)
            return _Result(row=rev)

        if "UPDATE public.reviewer_sessions SET revoked_at = now()" in sql:
            sess = self.sessions.get(params["token_hash"])
            if sess and sess["revoked_at"] is None:
                sess["revoked_at"] = datetime.now(timezone.utc)
            return _Result()

        if "SELECT payload FROM public.purchase_requests WHERE request_id=:id" in sql:
            req = self.requests.get(params["id"])
            return _Result(row={"payload": req} if req is not None else None)

        if "FROM public.procurement_workflows WHERE request_id=:request_id" in sql:
            matching = [w for w in self.workflows if w["request_id"] == params["request_id"]]
            return _Result(row=matching[-1] if matching else None)

        if "SELECT reviewer_id, decision FROM public.procurement_approvals WHERE workflow_id=:wf" in sql:
            return _Result(row=self.approvals.get(params["wf"]))

        if "SELECT 1 FROM public.procurement_approvals WHERE workflow_id=:wf" in sql:
            return _Result(row={"1": 1} if params["wf"] in self.approvals else None)

        if "INSERT INTO public.procurement_approvals" in sql:
            if params["workflow_id"] in self.approvals:
                raise RuntimeError("duplicate workflow approval")
            self.approvals[params["workflow_id"]] = dict(params)
            return _Result()

        if "UPDATE public.purchase_requests" in sql:
            self.requests[params["id"]] = json.loads(params["payload"])
            return _Result()

        if "INSERT INTO public.procurement_workflows" in sql:
            self.workflows.append(
                {
                    "workflow_id": params["id"],
                    "request_id": params["request_id"],
                    "status": params["s"],
                    "request_payload": json.loads(params["input"]),
                    "response_payload": json.loads(params["output"]),
                    "reviewed_run": params["review"],
                }
            )
            return _Result()

        raise AssertionError(f"Unexpected SQL: {sql}")


class ReviewerAuthAndApprovalTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.conn = _FakeAuthConnection()

    def test_scrypt_password_hashing_and_session_lifecycle(self):
        hashed = hash_password("StrongPass123!")
        self.assertTrue(verify_password("StrongPass123!", hashed))
        self.assertFalse(verify_password("WrongPass!", hashed))

        first = register_reviewer(
            self.conn,
            RegisterReviewerRequest(
                email="lead@example.com",
                full_name="Lead Approver",
                password="StrongPass123!",
                role="procurement_reviewer",
            ),
        )
        # First reviewer bootstraps as procurement_admin.
        self.assertEqual(first.reviewer.role, "procurement_admin")
        self.assertIsNotNone(resolve_reviewer_session(self.conn, first.access_token))

        # Second registration fails closed unless self-signup or admin acts.
        with self.assertRaises(HTTPException) as ctx:
            register_reviewer(
                self.conn,
                RegisterReviewerRequest(
                    email="second@example.com",
                    full_name="Second Reviewer",
                    password="AnotherPass123!",
                ),
            )
        self.assertEqual(ctx.exception.status_code, 403)

        # Self-signup enabled creates non-admin procurement_reviewer even if admin requested.
        second = register_reviewer(
            self.conn,
            RegisterReviewerRequest(
                email="second@example.com",
                full_name="Second Reviewer",
                password="AnotherPass123!",
                role="procurement_admin",
            ),
            allow_self_signup=True,
        )
        self.assertEqual(second.reviewer.role, "procurement_reviewer")

        # Invalid password rejected with 401.
        with self.assertRaises(HTTPException) as bad_login:
            authenticate_reviewer(self.conn, "lead@example.com", "WrongPass!")
        self.assertEqual(bad_login.exception.status_code, 401)

        # Login succeeds and logout revokes token.
        logged_in = authenticate_reviewer(self.conn, "lead@example.com", "StrongPass123!")
        self.assertEqual(logged_in.reviewer.reviewer_id, first.reviewer.reviewer_id)
        revoke_reviewer_session(self.conn, logged_in.access_token)
        self.assertIsNone(resolve_reviewer_session(self.conn, logged_in.access_token))

    async def test_review_route_requires_bearer_session(self):
        client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
        async with client:
            missing = await client.post(
                "/api/agents/procurement/requests/PR-1/review",
                json={"decision": "approved", "workflow_id": "WF-1"},
            )
            self.assertEqual(missing.status_code, 401)

    def test_authenticated_single_and_split_approvals_consume_once(self):
        session = register_reviewer(
            self.conn,
            RegisterReviewerRequest(
                email="approver@example.com",
                full_name="Priya Sharma",
                password="ApprovePass123!",
            ),
        )
        today = date.today()
        req_id = "PR-AUTH-SPLIT"
        self.conn.requests[req_id] = {
            "requestId": req_id,
            "itemName": "Business Laptop",
            "quantity": 80,
            "currency": "INR",
            "status": "Pending",
            "requiredDeliveryDate": (today + timedelta(days=14)).isoformat(),
        }
        quote_a = {
            "vendor_name": "Vendor A",
            "currency": "INR",
            "line_items": [
                {
                    "description": "Business Laptop 16GB RAM",
                    "quantity": 50,
                    "unit_price": Decimal("50000"),
                    "stated_line_total": Decimal("2500000"),
                }
            ],
            "tax_amount": Decimal("450000"),
            "shipping_amount": Decimal("1000"),
            "stated_total": Decimal("2951000"),
            "available_stock": 50,
            "min_order_qty": 10,
            "payment_terms": "Net 30",
            "quote_valid_until": today + timedelta(days=20),
            "quote_evidence_reference": "ref-a",
            "delivery_days": 5,
            "delivery_evidence_reference": "ref-a",
        }
        quote_c = {
            "vendor_name": "Vendor C",
            "currency": "INR",
            "line_items": [
                {
                    "description": "Business Laptop 16GB RAM",
                    "quantity": 45,
                    "unit_price": Decimal("52000"),
                    "stated_line_total": Decimal("2340000"),
                }
            ],
            "tax_amount": Decimal("421200"),
            "shipping_amount": Decimal("1200"),
            "stated_total": Decimal("2762400"),
            "available_stock": 45,
            "min_order_qty": 5,
            "payment_terms": "Net 30",
            "quote_valid_until": today + timedelta(days=20),
            "quote_evidence_reference": "ref-c",
            "delivery_days": 6,
            "delivery_evidence_reference": "ref-c",
        }
        eval_req = ProcurementEvaluationRequest(
            purchase_request_id=req_id,
            request_details={
                "item_description": "Business Laptop",
                "quantity": 80,
                "budget_amount": Decimal("5200000"),
                "currency": "INR",
                "specifications": ["16GB RAM"],
                "deadline": today + timedelta(days=14),
            },
            assessment_date=today,
            purchase_amount=Decimal("4800000"),
            currency="INR",
            budget={
                "currency": "INR",
                "allocated_amount": Decimal("5200000"),
                "committed_amount": Decimal("0"),
            },
            inventory_snapshot={
                "item_description": "Business Laptop",
                "on_hand_quantity": 0,
                "reserved_quantity": 0,
                "evidence_reference": "inv-main",
            },
            quotes=[quote_a, quote_c],
            vendor_records=[
                {"vendor_name": "Vendor A", "status": "active", "status_evidence_reference": "v-a"},
                {"vendor_name": "Vendor C", "status": "active", "status_evidence_reference": "v-c"},
            ],
            compliance_requirements={"policy_reference": "DEMO", "minimum_bid_count": 2},
            maximum_delivery_days=10,
        )

        with (
            patch("app.services.procurement_app.load_inputs", return_value=(eval_req, [], [])),
            patch("app.services.procurement_app.get_settings", return_value=Settings(gemini_api_key=None)),
        ):
            pending_resp = evaluate_saved(self.conn, req_id, WorkflowApprovalInput())
            pending_wf_id = pending_resp.workflow_run_id
            self.assertEqual(pending_resp.workflow_status, "awaiting_human_approval")
            self.assertTrue(pending_resp.split_plan and pending_resp.split_plan.is_split)

            # Stale workflow ID fails with 409.
            with self.assertRaises(HTTPException) as stale:
                review_saved_workflow(
                    self.conn,
                    req_id,
                    ReviewerDecisionInput(decision="approved", workflow_id="WF-STALE"),
                    session.reviewer,
                )
            self.assertEqual(stale.exception.status_code, 409)

            approved = review_saved_workflow(
                self.conn,
                req_id,
                ReviewerDecisionInput(decision="approved", workflow_id=pending_wf_id),
                session.reviewer,
            )
            self.assertEqual(approved.workflow_status, "mock_purchase_order_created")
            self.assertIsNotNone(approved.mock_purchase_order)
            self.assertTrue(approved.mock_purchase_order.is_split)
            self.assertEqual(len(approved.mock_purchase_order.allocations), 2)
            self.assertEqual(self.conn.requests[req_id]["status"], "PO Generated")

            # Idempotent retry returns the same mock PO without creating a second approval.
            retried = review_saved_workflow(
                self.conn,
                req_id,
                ReviewerDecisionInput(decision="approved", workflow_id=pending_wf_id),
                session.reviewer,
            )
            self.assertEqual(
                retried.mock_purchase_order.order_id,
                approved.mock_purchase_order.order_id,
            )
            self.assertEqual(len(self.conn.approvals), 1)

            # Conflicting decision on the same reviewed workflow_id fails with 409.
            with self.assertRaises(HTTPException) as conflict:
                review_saved_workflow(
                    self.conn,
                    req_id,
                    ReviewerDecisionInput(decision="rejected", workflow_id=pending_wf_id),
                    session.reviewer,
                )
            self.assertEqual(conflict.exception.status_code, 409)

    def test_authenticated_rejection_persists_rejected_without_po(self):
        session = register_reviewer(
            self.conn,
            RegisterReviewerRequest(
                email="rejector@example.com",
                full_name="Arjun Mehta",
                password="RejectPass123!",
            ),
        )
        today = date.today()
        req_id = "PR-AUTH-REJ"
        self.conn.requests[req_id] = {
            "requestId": req_id,
            "itemName": "Monitor",
            "quantity": 5,
            "currency": "INR",
            "status": "Pending",
            "requiredDeliveryDate": (today + timedelta(days=10)).isoformat(),
        }
        eval_req = ProcurementEvaluationRequest(
            purchase_request_id=req_id,
            request_details={
                "item_description": "Monitor",
                "quantity": 5,
                "budget_amount": Decimal("50000"),
                "currency": "INR",
                "deadline": today + timedelta(days=10),
            },
            assessment_date=today,
            purchase_amount=Decimal("45000"),
            currency="INR",
            budget={
                "currency": "INR",
                "allocated_amount": Decimal("50000"),
                "committed_amount": Decimal("0"),
            },
            inventory_snapshot={
                "item_description": "Monitor",
                "on_hand_quantity": 0,
                "reserved_quantity": 0,
                "evidence_reference": "inv-main",
            },
            quotes=[
                {
                    "vendor_name": "Apex",
                    "currency": "INR",
                    "line_items": [
                        {
                            "description": "Monitor",
                            "quantity": 5,
                            "unit_price": Decimal("9000"),
                            "stated_line_total": Decimal("45000"),
                        }
                    ],
                    "stated_total": Decimal("45000"),
                    "payment_terms": "Net 30",
                    "quote_valid_until": today + timedelta(days=10),
                    "quote_evidence_reference": "q-apex",
                    "delivery_days": 4,
                    "delivery_evidence_reference": "q-apex",
                }
            ],
            vendor_records=[
                {"vendor_name": "Apex", "status": "active", "status_evidence_reference": "v-apex"}
            ],
            compliance_requirements={"policy_reference": "DEMO"},
            maximum_delivery_days=10,
        )
        with (
            patch("app.services.procurement_app.load_inputs", return_value=(eval_req, [], [])),
            patch("app.services.procurement_app.get_settings", return_value=Settings(gemini_api_key=None)),
        ):
            pending_resp = evaluate_saved(self.conn, req_id, WorkflowApprovalInput())
            rejected = review_saved_workflow(
                self.conn,
                req_id,
                ReviewerDecisionInput(
                    decision="rejected",
                    workflow_id=pending_resp.workflow_run_id,
                    notes="Budget deferred to next quarter",
                ),
                session.reviewer,
            )
            self.assertEqual(rejected.workflow_status, "approval_rejected")
            self.assertIsNone(rejected.mock_purchase_order)
            self.assertEqual(rejected.approval.status, "rejected")
            self.assertEqual(self.conn.requests[req_id]["status"], "Rejected")

    def test_settings_enables_reviewer_self_signup_by_default(self):
        self.assertTrue(Settings(_env_file=None).allow_reviewer_self_signup)


if __name__ == "__main__":
    unittest.main()
