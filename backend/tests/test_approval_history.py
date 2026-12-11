import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from app.services.procurement_app import list_saved_workflows


class _Rows:
    def __init__(self, rows):
        self._rows = rows

    def mappings(self):
        return self

    def all(self):
        return self._rows


class _Connection:
    def __init__(self, rows):
        self.rows = rows
        self.statement = ""
        self.params = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def execute(self, statement, params):
        self.statement = str(statement)
        self.params = params
        return _Rows(self.rows)


class ApprovalHistoryTests(unittest.TestCase):
    def test_terminal_decisions_remain_in_workflow_history(self):
        rows = [
            {
                "workflow_id": "WF-NEW",
                "request_id": "PR-1",
                "status": "approval_rejected",
                "response_payload": {"workflow_status": "approval_rejected"},
                "created_at": datetime.now(timezone.utc),
            },
            {
                "workflow_id": "WF-OLD",
                "request_id": "PR-1",
                "status": "awaiting_human_approval",
                "response_payload": {"workflow_status": "awaiting_human_approval"},
                "created_at": datetime.now(timezone.utc),
            },
        ]
        connection = _Connection(rows)
        engine = type("Engine", (), {"connect": lambda self: connection})()

        with patch("app.services.procurement_app.get_engine", return_value=engine):
            result = list_saved_workflows()

        self.assertNotIn("status NOT IN", connection.statement)
        self.assertEqual([row["status"] for row in result], [
            "approval_rejected",
            "awaiting_human_approval",
        ])

    def test_history_filter_still_limits_results_to_requested_purchase(self):
        connection = _Connection([])
        engine = type("Engine", (), {"connect": lambda self: connection})()

        with patch("app.services.procurement_app.get_engine", return_value=engine):
            self.assertEqual(list_saved_workflows("PR-ONLY"), [])

        self.assertIn("WHERE request_id=:request_id", connection.statement)
        self.assertEqual(connection.params, {"request_id": "PR-ONLY"})


if __name__ == "__main__":
    unittest.main()
