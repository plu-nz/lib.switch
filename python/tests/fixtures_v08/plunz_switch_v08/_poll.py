"""Conditional polling with fail-safe state, shared by the clients and the backends."""

from __future__ import annotations

import asyncio
import contextlib
import email.utils
import random
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Generic, TypeVar

from ._http import HttpResponse

T = TypeVar("T")

DEFAULT_POLL_SECONDS = 60.0
MIN_POLL_SECONDS = 15.0
MAX_BACKOFF_SECONDS = 300.0
MAX_HINT_SECONDS = 3600.0
SECONDARY_LIMIT_SECONDS = 60.0


def clamp_interval(seconds: float) -> float:
    """The poll interval to use: at least ``MIN_POLL_SECONDS``."""
    if isinstance(seconds, bool) or not isinstance(seconds, int | float) or seconds != seconds:
        raise ValueError("poll_seconds must be a number")
    return max(MIN_POLL_SECONDS, float(seconds))


@dataclass(frozen=True)
class PollResult:
    changed: bool
    delay: float


class Poller(Generic[T]):
    """One source of truth: the last good value, its ETag, and the time to the next poll.

    Not thread-safe; the runners serialize calls to ``poll``.
    """

    def __init__(
        self,
        fetch: Callable[[str | None], HttpResponse],
        parse: Callable[[bytes], T],
        interval: float,
        *,
        jitter: Callable[[], float] = random.random,
        now: Callable[[], float] = time.time,
    ) -> None:
        self._fetch = fetch
        self._parse = parse
        self._interval = interval
        self._jitter = jitter
        self._now = now
        self.value: T | None = None
        self.etag: str | None = None
        self.failures = 0

    def _hint(self, response: HttpResponse) -> float:
        """Seconds the server asked us to wait: retry-after, a spent rate limit, x-poll-interval."""
        headers = response.headers
        hint = 0.0
        retry_after = headers.get("retry-after")
        if retry_after is not None:
            try:
                hint = float(retry_after)
            except ValueError:
                with contextlib.suppress(TypeError, ValueError):
                    when = email.utils.parsedate_to_datetime(retry_after)
                    hint = when.timestamp() - self._now()
        limited = response.status in (403, 429)
        if limited and headers.get("x-ratelimit-remaining") in (None, "0"):
            with contextlib.suppress(ValueError):
                reset = headers.get("x-ratelimit-reset")
                if reset is not None:
                    hint = max(hint, float(reset) - self._now() + 1.0)
        if limited and hint == 0.0:
            hint = SECONDARY_LIMIT_SECONDS  # a secondary limit with no headers: at least a minute
        with contextlib.suppress(ValueError):
            poll_interval = headers.get("x-poll-interval")
            if poll_interval is not None:
                hint = max(hint, float(poll_interval))
        return min(max(hint, 0.0), MAX_HINT_SECONDS)

    def _failed(self, response: HttpResponse | None) -> PollResult:
        self.failures += 1
        backoff = self._interval * 2 ** min(self.failures, 10)
        delay = min(backoff * (0.8 + 0.4 * self._jitter()), MAX_BACKOFF_SECONDS)
        if response is not None:
            delay = max(delay, self._hint(response))
        return PollResult(False, delay)

    def poll(self) -> PollResult:
        """One conditional request. Never raises: a failure keeps the last good value."""
        sent = self.etag
        try:
            response = self._fetch(sent)
        except Exception:
            return self._failed(None)
        if response.status == 304 and sent is not None:
            self.failures = 0
            return PollResult(False, max(self._interval, self._hint(response)))
        if response.status != 200:
            return self._failed(response)
        try:
            value = self._parse(response.body)
        except Exception:
            return self._failed(response)
        changed = value != self.value
        self.value = value
        self.etag = response.headers.get("etag")
        self.failures = 0
        return PollResult(changed, max(self._interval, self._hint(response)))


class SyncRunner:
    """Polls on a daemon thread."""

    def __init__(self, poller: Poller[Any], on_change: Callable[[], None], name: str) -> None:
        self._poller = poller
        self._on_change = on_change
        self._name = name
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._ready = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread is None and not self._stop.is_set():
            self._thread = threading.Thread(target=self._loop, name=self._name, daemon=True)
            self._thread.start()

    def _once(self) -> PollResult:
        with self._lock:
            result = self._poller.poll()
        self._ready.set()
        if result.changed:
            self._on_change()
        return result

    def _loop(self) -> None:
        while not self._stop.is_set():
            self._stop.wait(self._once().delay)

    def refresh(self) -> None:
        if not self._stop.is_set():
            self._once()

    def wait_ready(self, timeout: float | None = None) -> bool:
        return self._ready.wait(timeout)

    def close(self) -> None:
        self._stop.set()


class AsyncRunner:
    """Polls from an asyncio task; the blocking request runs in ``asyncio.to_thread``."""

    def __init__(self, poller: Poller[Any], on_change: Callable[[], None]) -> None:
        self._poller = poller
        self._on_change = on_change
        self._lock = threading.Lock()
        self._ready = asyncio.Event()
        self._task: asyncio.Task[None] | None = None
        self._closed = False

    def _poll_locked(self) -> PollResult:
        with self._lock:
            return self._poller.poll()

    async def _once(self) -> PollResult:
        result = await asyncio.to_thread(self._poll_locked)
        self._ready.set()
        if result.changed:
            self._on_change()
        return result

    async def _loop(self) -> None:
        while True:
            await asyncio.sleep((await self._once()).delay)

    def start(self) -> None:
        if self._task is None and not self._closed:
            self._task = asyncio.get_running_loop().create_task(self._loop())

    async def refresh(self) -> None:
        if not self._closed:
            await self._once()

    async def ready(self) -> None:
        await self._ready.wait()

    def close(self) -> None:
        self._closed = True
        if self._task is not None:
            self._task.cancel()

    async def aclose(self) -> None:
        self.close()
        if self._task is not None:
            with contextlib.suppress(asyncio.CancelledError):
                await self._task


class Subscribers:
    def __init__(self) -> None:
        self._fns: list[Callable[[], None]] = []
        self._lock = threading.Lock()

    def subscribe(self, fn: Callable[[], None]) -> Callable[[], None]:
        """Call ``fn`` after the rules change. Returns the function that unsubscribes."""
        with self._lock:
            self._fns.append(fn)

        def unsubscribe() -> None:
            with self._lock, contextlib.suppress(ValueError):
                self._fns.remove(fn)

        return unsubscribe

    def notify(self) -> None:
        with self._lock:
            fns = list(self._fns)
        for fn in fns:
            with contextlib.suppress(Exception):  # a faulty subscriber must not break the others
                fn()
