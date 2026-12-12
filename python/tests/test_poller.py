"""Polling rules without a network: backoff, rate limits, ETag and fail-safe state."""

from __future__ import annotations

import pytest

from plunz_switch._http import HttpResponse
from plunz_switch._poll import MAX_BACKOFF_SECONDS, Poller, clamp_interval


def make(
    responses: list[HttpResponse | Exception], now: float = 1000.0
) -> tuple[Poller[bytes], list[str | None]]:
    sent: list[str | None] = []
    queue = list(responses)

    def fetch(etag: str | None) -> HttpResponse:
        sent.append(etag)
        item = queue.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

    poller = Poller(fetch, lambda b: b, 60.0, jitter=lambda: 0.5, now=lambda: now)
    return poller, sent


def ok(body: bytes = b"v1", headers: dict[str, str] | None = None) -> HttpResponse:
    return HttpResponse(200, {"etag": '"e1"', **(headers or {})}, body)


def test_interval_has_a_15_second_minimum() -> None:
    assert clamp_interval(1) == 15.0
    assert clamp_interval(90) == 90.0
    with pytest.raises(ValueError, match="number"):
        clamp_interval(float("nan"))


def test_success_uses_etag_and_304_keeps_the_value() -> None:
    poller, sent = make([ok(), HttpResponse(304, {})])
    first = poller.poll()
    assert (first.changed, first.delay, poller.value) == (True, 60.0, b"v1")
    second = poller.poll()
    assert (second.changed, second.delay, poller.value) == (False, 60.0, b"v1")
    assert sent == [None, '"e1"']


def test_failures_back_off_exponentially_up_to_five_minutes_then_recover() -> None:
    poller, _ = make([ok(), *[HttpResponse(500, {})] * 5, ok()])
    poller.poll()
    delays = [poller.poll().delay for _ in range(5)]
    assert delays == [120.0, 240.0, MAX_BACKOFF_SECONDS, MAX_BACKOFF_SECONDS, MAX_BACKOFF_SECONDS]
    assert poller.value == b"v1"  # the last good value survives
    assert poller.poll().delay == 60.0


def test_jitter_stays_within_twenty_percent() -> None:
    poller, _ = make([HttpResponse(500, {})])
    poller._jitter = lambda: 1.0
    assert poller.poll().delay == pytest.approx(120.0 * 1.2)


def test_network_errors_and_bad_bodies_are_failures() -> None:
    def parse(body: bytes) -> bytes:
        raise ValueError("bad")

    poller, _ = make([OSError("down"), ok()])
    assert poller.poll().delay == 120.0
    poller._parse = parse
    assert poller.poll().delay == 240.0
    assert poller.value is None
    assert poller.etag is None


def test_retry_after_seconds_and_dates() -> None:
    poller, _ = make(
        [
            HttpResponse(429, {"retry-after": "900"}),
            HttpResponse(503, {"retry-after": "Sat, 01 Jan 2000 00:00:00 GMT"}),
        ],
        now=2_000_000_000.0,
    )
    assert poller.poll().delay == 900.0
    assert poller.poll().delay == 240.0  # a date in the past asks for nothing


def test_primary_rate_limit_waits_for_the_reset() -> None:
    limited = HttpResponse(403, {"x-ratelimit-remaining": "0", "x-ratelimit-reset": "1700"})
    poller, _ = make([limited], now=1000.0)
    assert poller.poll().delay == 701.0


def test_forbidden_with_budget_left_is_a_secondary_limit_of_a_minute() -> None:
    forbidden = HttpResponse(403, {"x-ratelimit-remaining": "10", "x-ratelimit-reset": "1700"})
    poller, _ = make([forbidden])
    poller._interval = 15.0
    assert poller.poll().delay == 60.0  # exponential 30 s, raised to the minute


def test_a_limit_with_no_headers_waits_a_minute() -> None:
    poller, _ = make([HttpResponse(429, {})])
    poller._interval = 15.0
    assert poller.poll().delay == 60.0


def test_x_poll_interval_is_a_floor() -> None:
    poller, _ = make([ok(headers={"x-poll-interval": "300"})])
    assert poller.poll().delay == 300.0


def test_hints_are_capped_at_an_hour() -> None:
    poller, _ = make([HttpResponse(429, {"retry-after": "999999"})])
    assert poller.poll().delay == 3600.0


def test_304_without_a_sent_etag_is_a_failure() -> None:
    poller, _ = make([HttpResponse(304, {})])
    assert poller.poll().delay == 120.0
