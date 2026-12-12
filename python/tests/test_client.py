from __future__ import annotations

import json
from collections.abc import Callable

import pytest

from conftest import SHA, FakeServer, Handler, Request, etag_of
from plunz_switch import Client

SWT = "swt_" + "a" * 43
Serve = Callable[[Handler], FakeServer]


def flags_server(serve: Serve) -> FakeServer:
    def respond(request: Request) -> tuple[int, dict[str, str], bytes]:
        if request.headers.get("authorization") != f"Bearer {SWT}":
            return 401, {}, b'{"error":"unauthorized"}'
        key = request.headers.get("x-switch-key")
        body = json.dumps(
            {"flags": {"new_scanner": key == "a", "opening_csv": True}, "revision": SHA},
            separators=(",", ":"),
        ).encode()
        tag = f'W/"{etag_of(body)[1:33]}"'
        if request.headers.get("if-none-match") == tag:
            return 304, {"ETag": tag}, b""
        return 200, {"ETag": tag}, body

    return serve(respond)


def test_client_returns_the_booleans_the_server_evaluated(serve: Serve) -> None:
    fake = flags_server(serve)
    client = Client(
        url=fake.url + "/",
        token=SWT,
        defaults={"new_scanner": False, "x": True},
        key="a",
        autostart=False,
    )
    assert client.is_enabled("new_scanner") is False  # defaults before the first answer
    assert client.revision() is None
    client.refresh()
    assert client.is_enabled("new_scanner") is True
    assert client.is_enabled("opening_csv") is True
    assert client.is_enabled("x") is True  # not served: the default
    assert client.revision() == SHA
    client.refresh()  # 304
    request = fake.requests[0]
    assert (request.path, request.headers["x-switch-key"]) == ("/v1/flags", "a")
    assert fake.requests[1].headers["if-none-match"]


def test_key_function_and_invalid_keys(serve: Serve) -> None:
    fake = flags_server(serve)
    keys = iter(["has space", None, "a"])
    client = Client(url=fake.url, token=SWT, defaults={}, key=lambda: next(keys), autostart=False)
    client.refresh()
    client.refresh()
    assert [r.headers.get("x-switch-key") for r in fake.requests] == [None, None]
    client.refresh()
    assert fake.requests[2].headers["x-switch-key"] == "a"
    assert client.is_enabled("new_scanner") is True


def test_unauthorized_keeps_defaults(serve: Serve) -> None:
    fake = flags_server(serve)
    client = Client(
        url=fake.url, token="swt_" + "b" * 43, defaults={"opening_csv": False}, autostart=False
    )
    client.refresh()
    assert client.is_enabled("opening_csv") is False


def test_background_thread(serve: Serve, fast: None) -> None:
    fake = flags_server(serve)
    with Client(url=fake.url, token=SWT, defaults={}, poll_seconds=0.01) as client:
        assert client.wait_ready(5)
        assert client.is_enabled("opening_csv") is True


def test_validation() -> None:
    with pytest.raises(ValueError, match="swt_"):
        Client(url="http://x", token="sws_" + "a" * 43, defaults={}, autostart=False)
    with pytest.raises(ValueError, match="http"):
        Client(url="ftp://x", token=SWT, defaults={}, autostart=False)
