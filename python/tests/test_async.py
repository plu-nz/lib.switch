from __future__ import annotations

import asyncio
import json
from collections.abc import Callable
from typing import Any

from conftest import SHA, SHA2, FakeServer, Handler, Rules, rules_doc
from plunz_switch import AsyncBackend, AsyncClient, from_server

SWS = "sws_" + "a" * 43
SWT = "swt_" + "a" * 43
Serve = Callable[[Handler], FakeServer]


def test_async_backend(serve: Serve, fast: None) -> None:
    rules = Rules(rules_doc(opening_csv={"enabled": True, "rollout": 0, "allow": ["a"]}), SWS)
    fake = serve(rules.respond)

    async def main() -> None:
        changes: list[int] = []
        async with AsyncBackend(
            project="stock",
            environment="dev",
            defaults={"opening_csv": False},
            source=from_server(fake.url, SWS),
            poll_seconds=0.01,
        ) as backend:
            backend.subscribe(lambda: changes.append(1))
            await asyncio.wait_for(backend.ready(), 5)
            assert backend.revision() == SHA
            assert backend.is_enabled("opening_csv", "a") is True
            assert backend.is_enabled("opening_csv", "b") is False
            rules.set(rules_doc(SHA2, opening_csv={"enabled": True, "rollout": 100}))
            for _ in range(500):
                if backend.revision() == SHA2:
                    break
                await asyncio.sleep(0.01)
            assert backend.is_enabled("opening_csv", "b") is True
            assert changes
        count = len(fake.requests)
        await asyncio.sleep(0.2)
        assert len(fake.requests) <= count + 1  # at most one request was already in flight

    asyncio.run(main())


def test_async_backend_refresh_and_close(serve: Serve) -> None:
    rules = Rules(rules_doc(), SWS)
    fake = serve(rules.respond)

    async def main() -> None:
        backend = AsyncBackend(
            project="stock", environment="dev", defaults={}, source=from_server(fake.url, SWS)
        )
        await backend.refresh()
        assert backend.revision() == SHA
        backend.close()
        await backend.refresh()  # closed: no request
        assert len(fake.requests) == 1

    asyncio.run(main())


def test_async_client(serve: Serve) -> None:
    def respond(request: Any) -> Any:
        body = json.dumps({"flags": {"opening_csv": True}, "revision": SHA}).encode()
        return 200, {"ETag": '"t"'}, body

    fake = serve(respond)

    async def main() -> None:
        async with AsyncClient(url=fake.url, token=SWT, defaults={"opening_csv": False}) as client:
            await asyncio.wait_for(client.ready(), 5)
            assert client.is_enabled("opening_csv") is True
            await client.refresh()

    asyncio.run(main())
