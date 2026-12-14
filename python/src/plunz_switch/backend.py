"""Backends: evaluate flags locally from rules polled from the snapshot branch or the server."""

from __future__ import annotations

import contextlib
from collections.abc import Callable, Mapping
from typing import Self

from ._http import HttpResponse, Transport, urllib_transport
from ._poll import (
    DEFAULT_POLL_SECONDS,
    AsyncRunner,
    Poller,
    Subscribers,
    SyncRunner,
    clamp_interval,
)
from ._values import FlagValue, check_defaults, resolve
from .rollout import is_enabled, is_valid_key, variant_value
from .rules import ENVIRONMENT_RE, PROJECT_RE, Rules, parse_rules, parse_rules_text
from .sources import RulesSource

__all__ = ["AsyncBackend", "Backend"]


class _BackendBase:
    def __init__(
        self,
        *,
        project: str,
        environment: str,
        defaults: Mapping[str, FlagValue],
        source: RulesSource,
        poll_seconds: float,
        initial: object,
        timeout: float,
        transport: Transport,
    ) -> None:
        if PROJECT_RE.fullmatch(project) is None:
            raise ValueError("invalid project name")
        if ENVIRONMENT_RE.fullmatch(environment) is None:
            raise ValueError("invalid environment name")
        self._project = project
        self._environment = environment
        self._defaults = check_defaults(defaults)
        self._source = source
        self._timeout = timeout
        self._transport = transport
        self._subscribers = Subscribers()
        self._poller: Poller[Rules] = Poller(self._fetch, self._parse, clamp_interval(poll_seconds))
        if initial is not None:
            with contextlib.suppress(ValueError):  # fail-safe: an invalid document is ignored
                self._poller.value = parse_rules(
                    parse_rules_text(initial) if isinstance(initial, str | bytes) else initial
                )

    def _fetch(self, etag: str | None) -> HttpResponse:
        return self._source.fetch(
            self._transport, self._project, self._environment, etag, self._timeout
        )

    def _parse(self, body: bytes) -> Rules:
        rules = parse_rules_text(body)
        if rules["project"] != self._project or rules["environment"] != self._environment:
            raise ValueError("rules are for another project or environment")
        return rules

    def is_enabled(self, flag: str, key: str | None = None) -> bool:
        """Evaluate locally. Never raises and never waits for the network.

        A key that is not 1 to 128 printable ASCII characters counts as no key. A flag the rules
        do not know falls back to its default, or to ``False`` when it has none.
        """
        rules = self._poller.value
        state = None if rules is None else rules["flags"].get(flag)
        if state is None:
            default = self._defaults.get(flag, False)
            return default if isinstance(default, bool) else False
        return is_enabled(flag, state, key if is_valid_key(key) else None)

    def get(self, flag: str, key: str | None = None) -> FlagValue:
        """The value of a flag, evaluated locally. Never raises and never waits for the network.

        A boolean for a boolean flag, the value of the variant for a multivariate one (a ``str``, a
        number, a ``dict`` or a ``list``). A value whose kind differs from the default's is replaced
        by the default, and so is a flag the rules do not know (``False`` when it has no default).
        A key that is not 1 to 128 printable ASCII characters counts as no key.
        """
        default: FlagValue = self._defaults.get(flag, False)
        rules = self._poller.value
        if rules is None:
            return default
        usable = key if is_valid_key(key) else None
        state = rules["flags"].get(flag)
        if state is not None:
            value: FlagValue = resolve(is_enabled(flag, state, usable), default)
            return value
        variant = rules.get("multivariate", {}).get(flag)
        if variant is not None:
            value = resolve(variant_value(flag, variant, usable), default)
            return value
        return default

    def revision(self) -> str | None:
        """The revision of the rules in use, or ``None`` before any rules arrived."""
        rules = self._poller.value
        return None if rules is None else rules["revision"]

    def subscribe(self, fn: Callable[[], None]) -> Callable[[], None]:
        """Call ``fn`` when the rules change. Returns the function that unsubscribes."""
        return self._subscribers.subscribe(fn)


class Backend(_BackendBase):
    """Threaded backend: a daemon thread polls; ``is_enabled`` is synchronous and local.

    ``source`` is ``from_github(...)`` or ``from_server(...)``. ``poll_seconds`` defaults to 60
    and is raised to the 15 s minimum. ``initial`` is a rules document (a dict, text or bytes)
    to start from; it is ignored when invalid.
    """

    def __init__(
        self,
        *,
        project: str,
        environment: str,
        defaults: Mapping[str, FlagValue],
        source: RulesSource,
        poll_seconds: float = DEFAULT_POLL_SECONDS,
        initial: object = None,
        timeout: float = 10.0,
        transport: Transport = urllib_transport,
        autostart: bool = True,
    ) -> None:
        super().__init__(
            project=project,
            environment=environment,
            defaults=defaults,
            source=source,
            poll_seconds=poll_seconds,
            initial=initial,
            timeout=timeout,
            transport=transport,
        )
        self._runner = SyncRunner(self._poller, self._subscribers.notify, "plunz-switch-backend")
        if autostart:
            self.start()

    def start(self) -> None:
        """Start polling (done by the constructor unless ``autostart=False``)."""
        self._runner.start()

    def wait_ready(self, timeout: float | None = None) -> bool:
        """Wait until the first poll finished, successfully or not. Returns whether it did."""
        return self._runner.wait_ready(timeout)

    def refresh(self) -> None:
        """Poll now, in the calling thread."""
        self._runner.refresh()

    def close(self) -> None:
        self._runner.close()

    def __enter__(self) -> Self:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()


class AsyncBackend(_BackendBase):
    """asyncio backend: a task polls and the HTTP runs through ``asyncio.to_thread``.

    ``is_enabled`` is synchronous. Call ``await start()`` (or use ``async with``) inside a running
    loop; ``await ready()`` waits for the first poll.
    """

    def __init__(
        self,
        *,
        project: str,
        environment: str,
        defaults: Mapping[str, FlagValue],
        source: RulesSource,
        poll_seconds: float = DEFAULT_POLL_SECONDS,
        initial: object = None,
        timeout: float = 10.0,
        transport: Transport = urllib_transport,
    ) -> None:
        super().__init__(
            project=project,
            environment=environment,
            defaults=defaults,
            source=source,
            poll_seconds=poll_seconds,
            initial=initial,
            timeout=timeout,
            transport=transport,
        )
        self._runner = AsyncRunner(self._poller, self._subscribers.notify)

    async def start(self) -> None:
        self._runner.start()

    async def ready(self) -> None:
        """Wait until the first poll finished, successfully or not."""
        await self._runner.ready()

    async def refresh(self) -> None:
        """Poll now."""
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
