"""Bounded, per-process sliding-window request limiting."""

import math
import time
from collections import OrderedDict, deque
from collections.abc import Callable
from dataclasses import dataclass
from threading import Lock

from .results import Decision, Finding, Reason, Severity, Status


@dataclass(frozen=True, slots=True)
class RateLimitResult(Decision):
    remaining: int = 0
    retry_after_seconds: float = 0.0


class RateLimiter:
    """Track accepted requests per key using a monotonic clock and one lock."""

    def __init__(
        self, *, limit: int, window_seconds: float, max_keys: int = 10000,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if (
            type(limit) is not int or type(max_keys) is not int
            or limit < 1 or max_keys < 1
            or not math.isfinite(window_seconds) or window_seconds <= 0
        ):
            raise ValueError("Rate limits, window and capacity must be finite and positive.")
        self._limit = limit
        self._window = window_seconds
        self._max_keys = max_keys
        self._clock = clock
        self._last_time: float | None = None
        self._lock = Lock()
        self._keys: OrderedDict[str, deque[float]] = OrderedDict()

    def check(self, key: str) -> RateLimitResult:
        """Consume one slot on success. Denials do not extend the window."""
        if not isinstance(key, str) or not key.strip() or len(key) > 256:
            return RateLimitResult(Status.BLOCK, (
                Finding(Reason.INVALID_FORMAT, Severity.HIGH, "A bounded rate limit key is required."),
            ))
        with self._lock:
            now = self._clock()
            if not math.isfinite(now) or (self._last_time is not None and now < self._last_time):
                raise ValueError("Rate limit clock must return finite monotonic timestamps.")
            self._last_time = now
            # Ordered by last accepted request, so expired keys form a prefix.
            while self._keys:
                oldest_key = next(iter(self._keys))
                if now - self._keys[oldest_key][-1] < self._window:
                    break
                self._keys.popitem(last=False)
            events = self._keys.get(key)
            if events is None:
                if len(self._keys) >= self._max_keys:
                    oldest = next(iter(self._keys.values()))
                    return RateLimitResult(Status.BLOCK, (
                        Finding(Reason.RATE_LIMIT_CAPACITY, Severity.WARNING, "Rate limit key capacity is temporarily full."),
                    ), retry_after_seconds=self._window - (now - oldest[-1]))
                events = self._keys[key] = deque()
            while events and now - events[0] >= self._window:
                events.popleft()
            if len(events) == self._limit:
                return RateLimitResult(Status.BLOCK, (
                    Finding(Reason.RATE_LIMITED, Severity.WARNING, "Request rate exceeds the configured limit."),
                ), retry_after_seconds=self._window - (now - events[0]))
            events.append(now)
            self._keys.move_to_end(key)
            return RateLimitResult(Status.ALLOW, remaining=self._limit - len(events))
