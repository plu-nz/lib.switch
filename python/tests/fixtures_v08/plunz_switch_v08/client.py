"""Clients of ``GET /v1/flags``: the server evaluates, the SDK returns booleans."""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping
from typing import Self

from ._http import HttpResponse, Transport, check_url, header_safe, urllib_transport
from ._poll import (
    DEFAULT_POLL_SECONDS,
    AsyncRunner,
    Poller,
    Subscribers,
    SyncRunner,
    clamp_interval,
)
from .rollout import is_valid_key

__all__ = ["AsyncClient", "Client"]

KeySource = str | Callable[[], str | None] | None


class _ClientBase:
    def __init__(
        self,
        *,
        url: str,
        token: str,
        defaults: Mapping[str, bool],
        key: KeySource,
        poll_seconds: float,
        timeout: float,
        transport: Transport,
    ) -> None:
        self._url = check_url(url).rstrip("/")
        if not token.startswith("swt_"):
            raise ValueError("token must be a client token starting with swt_")
        self._token = header_safe("token", token)
        if not all(isinstance(v, bool) for v in defaults.values()):
            raise TypeError("defaults must map flag names to booleans")
        self._defaults = dict(defaults)
        self._key = key
        self._timeout = timeout
        self._transport = transport
        self._revision: str | None = None
        self._subscribers = Subscribers()
        self._poller: Poller[dict[str, bool]] = Poller(
            self._fetch, self._parse, clamp_interval(poll_seconds)
        )

    def _resolve_key(self) -> str | None:
        key = self._key() if callable(self._key) else self._key
        return key if is_valid_key(key) else None  # an invalid key means no key

    def _fetch(self, etag: str | None) -> HttpResponse:
        headers = {"Authorization": f"Bearer {self._token}", "Accept": "application/json"}
        key = self._resolve_key()
        if key is not None:
            headers["X-Switch-Key"] = key
        if etag:
            headers["If-None-Match"] = etag
        return self._transport("GET", f"{self._url}/v1/flags", headers, None, self._timeout)

    def _parse(self, body: bytes) -> dict[str, bool]:
        value = json.loads(body)
        flags = value["flags"]
        if not isinstance(flags, dict):
            raise ValueError("invalid flags response")
        self._revision = value.get("revision") if isinstance(value.get("revision"), str) else None
        return {k: v for k, v in flags.items() if isinstance(v, bool)}

    def is_enabled(self, flag: str) -> bool:
        """The flag as the server evaluated it for this client's key; the default when unknown.

        The rollout key belongs to the client (``key=``), because the server evaluates it.
        """
        flags = self._poller.value
        if flags is not None and flag in flags:
            return flags[flag]
        return self._defaults.get(flag, False)

    def revision(self) -> str | None:
        return self._revision if self._poller.value is not None else None

    def subscribe(self, fn: Callable[[], None]) -> Callable[[], None]:
        return self._subscribers.subscribe(fn)


class Client(_ClientBase):
    """Threaded client of ``/v1/flags`` with a client token (``swt_``).

    ``key`` is a rollout key (a string, or a function called before every request).
    """

    def __init__(
        self,
        *,
        url: str,
        token: str,
        defaults: Mapping[str, bool],
        key: KeySource = None,
        poll_seconds: float = DEFAULT_POLL_SECONDS,
        timeout: float = 10.0,
        transport: Transport = urllib_transport,
        autostart: bool = True,
    ) -> None:
        super().__init__(
            url=url,
            token=token,
            defaults=defaults,
            key=key,
            poll_seconds=poll_seconds,
            timeout=timeout,
            transport=transport,
        )
        self._runner = SyncRunner(self._poller, self._subscribers.notify, "plunz-switch-client")
        if autostart:
            self.start()

    def start(self) -> None:
        self._runner.start()

    def wait_ready(self, timeout: float | None = None) -> bool:
        return self._runner.wait_ready(timeout)

    def refresh(self) -> None:
        self._runner.refresh()

    def close(self) -> None:
        self._runner.close()

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()


class AsyncClient(_ClientBase):
    """asyncio client of ``/v1/flags``; ``await start()`` or ``async with`` in a running loop."""

    def __init__(
        self,
        *,
        url: str,
        token: str,
        defaults: Mapping[str, bool],
        key: KeySource = None,
        poll_seconds: float = DEFAULT_POLL_SECONDS,
        timeout: float = 10.0,
        transport: Transport = urllib_transport,
    ) -> None:
        super().__init__(
            url=url,
            token=token,
            defaults=defaults,
            key=key,
            poll_seconds=poll_seconds,
            timeout=timeout,
            transport=transport,
        )
        self._runner = AsyncRunner(self._poller, self._subscribers.notify)

    async def start(self) -> None:
        self._runner.start()

    async def ready(self) -> None:
        await self._runner.ready()

    async def refresh(self) -> None:
        await self._runner.refresh()

    def close(self) -> None:
        self._runner.close()

    async def aclose(self) -> None:
        await self._runner.aclose()

    async def __aenter__(self) -> Self:
        await self.start()
        return self

    async def __aexit__(self, *exc: object) -> None:
        await self.aclose()
