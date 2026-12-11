import json
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from fastapi import HTTPException

from app.core.config import Settings
from app.schemas.application import WorkflowApprovalInput
from app.schemas.procurement import ProcurementEvaluationRequest
from app.services.procurement_app import evaluate_saved


class Result:
    def __init__(self, row=None): self.row = row
    def scalar_one_or_none(self): return self.row
    def mappings(self): return self
    def first(self): return self.row


class WorkflowConnection:
    def __init__(self, request):
        self.request = request
        self.latest = None
        self.saved = []

    def execute(self, statement, params):
        sql = str(statement)
        if 'FROM public.purchase_requests' in sql:
            return Result(self.request)
        if 'FROM public.procurement_workflows' in sql:
            return Result(self.latest)
        if 'INSERT INTO public.procurement_workflows' in sql:
            self.latest = {
                'workflow_id': params['id'], 'status': params['s'],
                'request_payload': json.loads(params['input']),
                'response_payload': json.loads(params['output']),
                'reviewed_run': params['review'],
            }
            self.saved.append(self.latest)
            return Result()
        raise AssertionError(sql)


class SavedApprovalTests(unittest.TestCase):
    def test_saved_recommendation_replays_but_unverified_approvals_fail_closed(self):
        today = date.today()
        request = {'requestId':'PR-TEST','itemName':'Office Monitor','currency':'INR',
                   'requiredDeliveryDate':(today + timedelta(days=10)).isoformat()}
        quotes = []
        for name, unit in [('Apex', 9000), ('Nova', 9500)]:
            quotes.append(dict(vendor_name=name, currency='INR',
                line_items=[dict(description='Office Monitor HDMI',quantity=5,unit_price=unit,
                                 stated_line_total=5*unit)], tax_amount=0, shipping_amount=0,
                stated_total=5*unit,payment_terms='Net 30',quote_valid_until=today+timedelta(days=30),
                quote_evidence_reference=name,delivery_days=5,delivery_evidence_reference=name))
        agent_input = ProcurementEvaluationRequest(
            purchase_request_id='PR-TEST',
            request_details=dict(item_description='Office Monitor',quantity=5,budget_amount=50000,
                currency='INR',specifications=['HDMI'],deadline=today+timedelta(days=10)),
            inventory_snapshot=dict(item_description='Office Monitor',on_hand_quantity=0,
                reserved_quantity=0,evidence_reference='inventory:confirmed'),
            quotes=quotes, vendor_records=[dict(vendor_name=name,status='active',
                status_evidence_reference=name) for name in ['Apex','Nova']],
            currency='INR',purchase_amount=50000,
            budget=dict(currency='INR',allocated_amount=50000,committed_amount=0),
            compliance_requirements=dict(policy_reference='DEMO-BASELINE',minimum_bid_count=2),
            maximum_delivery_days=10)
        connection = WorkflowConnection(request)
        settings = Settings(gemini_api_key=None)
        def inputs(*_): return agent_input, [], []
        with patch('app.services.procurement_app.load_inputs', side_effect=inputs), \
             patch('app.services.procurement_app.get_settings', return_value=settings):
            events = []
            first = evaluate_saved(connection, 'PR-TEST', WorkflowApprovalInput(), on_event=events.append)
            self.assertEqual(first.workflow_status, 'awaiting_human_approval')
            self.assertTrue(any(event.get('node') == 'sourcing' for event in events))
            self.assertEqual(first.recommended_vendor, 'Apex')
            again = evaluate_saved(connection, 'PR-TEST', WorkflowApprovalInput())
            self.assertEqual(again.workflow_run_id, first.workflow_run_id)
            self.assertEqual(len(connection.saved), 1)
            for workflow_id in ("stale-run", first.workflow_run_id, first.workflow_run_id, None):
                with self.subTest(workflow_id=workflow_id), self.assertRaises(HTTPException) as exc:
                    evaluate_saved(connection, 'PR-TEST', WorkflowApprovalInput(
                        human_approval='approved', workflow_id=workflow_id,
                    ))
                self.assertEqual(exc.exception.status_code, 403)
            self.assertEqual(len(connection.saved), 1)
            self.assertIsNone(first.mock_purchase_order)



if __name__ == '__main__': unittest.main()
