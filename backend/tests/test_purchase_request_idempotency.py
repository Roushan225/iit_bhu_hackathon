import asyncio
import json
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import date, timedelta
from threading import Lock
from unittest.mock import patch
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db.session import get_engine
from app.main import app


def request_body(title="Synthetic idempotency test", *, quantity=2):
    return {
        "title": title,
        "itemName": "Synthetic network adapter",
        "category": "Testing",
        "description": "Synthetic request for idempotency tests",
        "quantity": quantity,
        "estimatedUnitPrice": 125.50,
        "department": "Test Department",
        "requestedBy": "Synthetic Test Runner",
        "justification": "Verify safe retry behavior",
        "requiredDeliveryDate": (date.today() + timedelta(days=14)).isoformat(),
        "currency": "INR",
        "specifications": ["synthetic test specification"],
    }


class _Result:
    def __init__(self, row=None):
        self.row = row

    def mappings(self):
        return self

    def first(self):
        return self.row


class _IdempotencyConnection:
    """Small SQL protocol fake; real uniqueness is covered by opt-in PG tests below."""

    def __init__(self):
        self.lock = Lock()
        self.by_key = {}
        self.by_request_id = {}

    def execute(self, statement, params):
        query = str(statement)
        if query.lstrip().startswith("INSERT INTO public.purchase_requests"):
            key = params["idempotency_key"]
            with self.lock:
                if key is not None and key in self.by_key:
                    return _Result()
                payload = json.loads(params["payload"])
                record = {
                    "payload": payload,
                    "request_fingerprint": params["request_fingerprint"],
                }
                self.by_request_id[params["request_id"]] = record
                if key is not None:
                    self.by_key[key] = record
                return _Result({"payload": payload})
        if "SELECT payload, request_fingerprint" in query:
            with self.lock:
                return _Result(self.by_key.get(params["idempotency_key"]))
        raise AssertionError(f"Unexpected SQL: {query}")


class _Transaction:
    def __init__(self, connection):
        self.connection = connection

    def __enter__(self):
        return self.connection

    def __exit__(self, *_):
        return False


class _Engine:
    def __init__(self):
        self.connection = _IdempotencyConnection()

    def begin(self):
        return _Transaction(self.connection)


class PurchaseRequestIdempotencyRouteTests(unittest.TestCase):
    def setUp(self):
        self.engine = _Engine()
        self.route_patch = patch(
            "app.api.routes.application_data.get_engine", return_value=self.engine
        )
        self.route_patch.start()
        self.addCleanup(self.route_patch.stop)
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()
        self.addCleanup(self.client_context.__exit__, None, None, None)

    def test_same_key_replays_original_request(self):
        key = str(uuid4())
        first = self.client.post("/api/requests", json=request_body(), headers={"Idempotency-Key": key})
        second = self.client.post("/api/requests", json=request_body(), headers={"Idempotency-Key": key})

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(first.json()["data"]["requestId"], second.json()["data"]["requestId"])
        self.assertEqual(len(self.engine.connection.by_request_id), 1)

    def test_retry_after_lost_response_returns_committed_request(self):
        key = str(uuid4())
        body = request_body()
        # The first response is deliberately ignored, simulating a client timeout
        # after the server committed the request.
        self.client.post("/api/requests", json=body, headers={"Idempotency-Key": key})
        retry = self.client.post("/api/requests", json=body, headers={"Idempotency-Key": key})

        self.assertEqual(retry.status_code, 200)
        self.assertEqual(len(self.engine.connection.by_request_id), 1)
        self.assertEqual(len(self.engine.connection.by_key), 1)

    def test_concurrent_same_key_requests_create_one_record(self):
        key = str(uuid4())
        body = request_body()

        def submit():
            return self.client.post("/api/requests", json=body, headers={"Idempotency-Key": key})

        with ThreadPoolExecutor(max_workers=8) as pool:
            responses = list(pool.map(lambda _: submit(), range(8)))

        self.assertEqual(sum(response.status_code == 201 for response in responses), 1)
        self.assertEqual(sum(response.status_code == 200 for response in responses), 7)
        self.assertEqual(len({response.json()["data"]["requestId"] for response in responses}), 1)
        self.assertEqual(len(self.engine.connection.by_request_id), 1)

    def test_different_keys_allow_identical_legitimate_requests(self):
        body = request_body()
        responses = [
            self.client.post("/api/requests", json=body, headers={"Idempotency-Key": str(uuid4())})
            for _ in range(2)
        ]

        self.assertEqual([response.status_code for response in responses], [201, 201])
        self.assertNotEqual(
            responses[0].json()["data"]["requestId"], responses[1].json()["data"]["requestId"]
        )
        self.assertEqual(len(self.engine.connection.by_request_id), 2)

    def test_same_key_with_changed_body_conflicts_without_creating_another_record(self):
        key = str(uuid4())
        first = self.client.post("/api/requests", json=request_body(), headers={"Idempotency-Key": key})
        changed = self.client.post(
            "/api/requests", json=request_body(quantity=3), headers={"Idempotency-Key": key}
        )

        self.assertEqual(first.status_code, 201)
        self.assertEqual(changed.status_code, 409)
        self.assertEqual(len(self.engine.connection.by_request_id), 1)

    def test_invalid_key_is_rejected_and_missing_key_remains_compatible(self):
        invalid = self.client.post(
            "/api/requests", json=request_body(), headers={"Idempotency-Key": "not-a-uuid"}
        )
        first = self.client.post("/api/requests", json=request_body())
        second = self.client.post("/api/requests", json=request_body())

        self.assertEqual(invalid.status_code, 422)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertNotEqual(first.json()["data"]["requestId"], second.json()["data"]["requestId"])
        self.assertEqual(len(self.engine.connection.by_request_id), 2)

    def test_cors_preflight_allows_idempotency_header(self):
        response = self.client.options(
            "/api/requests",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type,idempotency-key",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("idempotency-key", response.headers["access-control-allow-headers"].lower())


@unittest.skipUnless(
    os.environ.get("PROCUREPILOT_RUN_DB_INTEGRATION_TESTS") == "1",
    "Set PROCUREPILOT_RUN_DB_INTEGRATION_TESTS=1 to run PostgreSQL idempotency integration tests",
)
class PurchaseRequestIdempotencyPostgresTests(unittest.TestCase):
    """Opt-in integration checks use random synthetic rows and clean up only those rows."""

    @classmethod
    def setUpClass(cls):
        cls.engine = get_engine()
        cls.client_context = TestClient(app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)

    def setUp(self):
        self.title = f"Synthetic idempotency integration {uuid4()}"
        self.body = request_body(self.title)

    def tearDown(self):
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """DELETE FROM public.purchase_requests
                    WHERE title=:title AND requested_by='Synthetic Test Runner'"""
                ),
                {"title": self.title},
            )

    def post(self, key=None, body=None):
        headers = {"Idempotency-Key": key} if key is not None else {}
        return self.client.post("/api/requests", json=body or self.body, headers=headers)

    def count_key(self, key):
        with self.engine.connect() as connection:
            return connection.execute(
                text("SELECT count(*) FROM public.purchase_requests WHERE idempotency_key=:key"),
                {"key": key},
            ).scalar_one()

    def test_same_key_and_lost_response_retry_leave_one_postgres_row(self):
        key = str(uuid4())
        first = self.post(key)
        retry = self.post(key)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(first.json()["data"]["requestId"], retry.json()["data"]["requestId"])
        self.assertEqual(self.count_key(key), 1)

    def test_concurrent_same_key_requests_leave_one_postgres_row(self):
        key = str(uuid4())

        async def submit_concurrently():
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                return await asyncio.gather(*(
                    client.post("/api/requests", json=self.body, headers={"Idempotency-Key": key})
                    for _ in range(8)
                ))

        responses = asyncio.run(submit_concurrently())
        self.assertEqual(sum(response.status_code == 201 for response in responses), 1)
        self.assertEqual(sum(response.status_code == 200 for response in responses), 7)
        self.assertEqual(len({response.json()["data"]["requestId"] for response in responses}), 1)
        self.assertEqual(self.count_key(key), 1)

    def test_distinct_keys_create_two_identical_postgres_requests(self):
        keys = [str(uuid4()), str(uuid4())]
        first, second = [self.post(key) for key in keys]
        self.assertEqual((first.status_code, second.status_code), (201, 201))
        self.assertNotEqual(first.json()["data"]["requestId"], second.json()["data"]["requestId"])
        self.assertEqual(sum(self.count_key(key) for key in keys), 2)

    def test_malformed_key_has_no_record_and_missing_key_is_compatible(self):
        invalid = self.client.post(
            "/api/requests", json=self.body, headers={"Idempotency-Key": "invalid"}
        )
        missing = self.post()
        self.assertEqual(invalid.status_code, 422)
        self.assertEqual(missing.status_code, 201)
        with self.engine.connect() as connection:
            key = connection.execute(
                text("SELECT idempotency_key FROM public.purchase_requests WHERE title=:title"),
                {"title": self.title},
            ).scalar_one()
        self.assertIsNone(key)


if __name__ == "__main__":
    unittest.main()
