import unittest
from concurrent.futures import ThreadPoolExecutor

from app.guardrails.rate_limit import RateLimiter
from app.guardrails.results import Reason, Status


class RateLimitTests(unittest.TestCase):
    def setUp(self):
        self.now = 10.0
        self.limiter = RateLimiter(limit=2, window_seconds=4, max_keys=2, clock=lambda: self.now)

    def test_sliding_window_and_isolation(self):
        self.assertEqual(self.limiter.check("A").remaining, 1)
        self.now = 11.0
        self.assertEqual(self.limiter.check("A").remaining, 0)
        self.assertEqual(self.limiter.check("B").remaining, 1)
        self.now = 13.5
        denied = self.limiter.check("A")
        self.assertEqual(denied.retry_after_seconds, 0.5)
        self.assertEqual(denied.findings[0].code, Reason.RATE_LIMITED)
        self.now = 14.0
        self.assertEqual(self.limiter.check("A").status, Status.ALLOW)
        self.assertEqual(self.limiter.check("A").retry_after_seconds, 1.0)

    def test_capacity_fails_closed_and_reclaims_idle_keys(self):
        self.limiter.check("A")
        self.now += 1
        self.limiter.check("B")
        denied = self.limiter.check("C")
        self.assertEqual(denied.findings[0].code, Reason.RATE_LIMIT_CAPACITY)
        self.assertEqual(denied.retry_after_seconds, 3.0)
        self.now += 3
        self.assertEqual(self.limiter.check("C").status, Status.ALLOW)

    def test_concurrent_consumption(self):
        with ThreadPoolExecutor(max_workers=12) as pool:
            results = list(pool.map(self.limiter.check, ["same-key"] * 100))
        self.assertEqual(sum(result.status == Status.ALLOW for result in results), 2)

    def test_invalid_keys_and_settings(self):
        for key in ("", "  ", "x" * 257, None):
            self.assertEqual(self.limiter.check(key).findings[0].code, Reason.INVALID_FORMAT)
        for settings in ({"limit": 0}, {"window_seconds": float("inf")}, {"max_keys": 0}):
            with self.assertRaises(ValueError):
                RateLimiter(**({"limit": 2, "window_seconds": 1} | settings))

    def test_bad_clock_read_does_not_reset_active_quota(self):
        limiter = RateLimiter(limit=1, window_seconds=0.25, clock=lambda: self.now)
        self.assertEqual(limiter.check("key").status, Status.ALLOW)
        for value in (9.0, float("nan"), float("inf")):
            self.now = value
            with self.assertRaisesRegex(ValueError, "finite monotonic"):
                limiter.check("key")
        self.now = 10.125
        self.assertEqual(limiter.check("key").retry_after_seconds, 0.125)
        self.now = 10.25
        self.assertEqual(limiter.check("key").status, Status.ALLOW)
