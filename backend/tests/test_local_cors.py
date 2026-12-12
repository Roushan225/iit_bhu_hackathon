import unittest

from fastapi.testclient import TestClient

from app.main import app


class LocalDevelopmentCorsTests(unittest.TestCase):
    def test_preflight_allows_localhost_vite_ports(self):
        with TestClient(app) as client:
            for origin in (
                "http://localhost:5173",
                "http://localhost:5175",
                "http://127.0.0.1:5174",
                "http://localhost:62000",
            ):
                with self.subTest(origin=origin):
                    response = client.options(
                        "/api/requests",
                        headers={
                            "Origin": origin,
                            "Access-Control-Request-Method": "GET",
                            "Access-Control-Request-Headers": "content-type,authorization",
                        },
                    )

                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(
                        response.headers.get("access-control-allow-origin"), origin
                    )
                    self.assertIn(
                        "GET", response.headers.get("access-control-allow-methods", "")
                    )
                    allowed_headers = response.headers.get(
                        "access-control-allow-headers", ""
                    ).lower()
                    self.assertIn("content-type", allowed_headers)
                    self.assertIn("authorization", allowed_headers)

    def test_preflight_allows_vercel_production_origin(self):
        from app.core.config import Settings

        default_origins = [
            item.strip().rstrip("/")
            for item in Settings(_env_file=None).cors_origins.split(",")
            if item.strip().rstrip("/")
        ]
        self.assertIn("https://iit-bhu-hackathon.vercel.app", default_origins)
        with TestClient(app) as client:
            response = client.options(
                "/api/requests",
                headers={
                    "Origin": "https://iit-bhu-hackathon.vercel.app",
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "content-type,authorization",
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.headers.get("access-control-allow-origin"),
            "https://iit-bhu-hackathon.vercel.app",
        )

    def test_preflight_rejects_non_local_origins(self):
        with TestClient(app) as client:
            response = client.options(
                "/api/requests",
                headers={
                    "Origin": "https://attacker.example",
                    "Access-Control-Request-Method": "GET",
                },
            )

        self.assertEqual(response.status_code, 400)
        self.assertNotIn("access-control-allow-origin", response.headers)

    def test_unhandled_error_response_keeps_cors_headers(self):
        fastapi_app = app
        original_routes = list(fastapi_app.router.routes)

        def fail():
            raise RuntimeError("synthetic internal error")

        fastapi_app.add_api_route("/__cors_error_probe__", fail, methods=["GET"])
        try:
            with TestClient(app, raise_server_exceptions=False) as client:
                response = client.get(
                    "/__cors_error_probe__",
                    headers={"Origin": "http://localhost:5175"},
                )
        finally:
            fastapi_app.router.routes[:] = original_routes

        self.assertEqual(response.status_code, 500)
        self.assertEqual(
            response.headers.get("access-control-allow-origin"),
            "http://localhost:5175",
        )


if __name__ == "__main__":
    unittest.main()
