"""In-process fakes: a tiny HTTP server driven by a handler function, and a fake rules source."""

from __future__ import annotations

import hashlib
import json
import threading
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import pytest

from plunz_switch import _poll

VECTORS: dict[str, Any] = json.loads(
    (Path(__file__).resolve().parents[2] / "test" / "vectors.json").read_text(encoding="utf-8")
)
SHA = "0123456789abcdef0123456789abcdef01234567"
SHA2 = "fedcba9876543210fedcba9876543210fedcba98"


def rules_doc(revision: str = SHA, **flags: dict[str, Any]) -> dict[str, Any]:
    return {
        "schemaVersion": 1,
        "revision": revision,
        "project": "stock",
        "environment": "dev",
        "flags": flags or {"opening_csv": {"enabled": True, "rollout": 100}},
    }


def dumps(doc: object) -> bytes:
    return (json.dumps(doc, separators=(",", ":")) + "\n").encode()


@dataclass
class Request:
    method: str
    path: str
    headers: dict[str, str]
    body: bytes


Reply = tuple[int, dict[str, str], bytes]
Handler = Callable[[Request], Reply]


@dataclass
class FakeServer:
    handler: Handler
    url: str = ""
    requests: list[Request] = field(default_factory=list)


def _make_handler(server: FakeServer) -> type[BaseHTTPRequestHandler]:
    class H(BaseHTTPRequestHandler):
        def _serve(self) -> None:
            length = int(self.headers.get("Content-Length") or 0)
            request = Request(
                self.command,
                self.path,
                {k.lower(): v for k, v in self.headers.items()},
                self.rfile.read(length),
            )
            server.requests.append(request)
            status, headers, body = server.handler(request)
            self.send_response(status)
            for name, value in headers.items():
                self.send_header(name, value)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_GET = do_POST = _serve

        def log_message(self, *args: object) -> None:
            pass

    return H


@pytest.fixture
def serve() -> Iterator[Callable[[Handler], FakeServer]]:
    started: list[ThreadingHTTPServer] = []

    def start(handler: Handler) -> FakeServer:
        fake = FakeServer(handler)
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), _make_handler(fake))
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        started.append(httpd)
        fake.url = f"http://127.0.0.1:{httpd.server_address[1]}"
        return fake

    yield start
    for httpd in started:
        httpd.shutdown()
        httpd.server_close()


def etag_of(body: bytes) -> str:
    return '"' + hashlib.sha256(body).hexdigest() + '"'


class Rules:
    """A mutable fake source of one rules document, with ETags, 304 and a failure switch."""

    def __init__(self, doc: object, token: str) -> None:
        self.body = dumps(doc)
        self.token = token
        self.fail: Reply | None = None

    def set(self, doc: object) -> None:
        self.body = dumps(doc)

    def respond(self, request: Request) -> Reply:
        if request.headers.get("authorization") != f"Bearer {self.token}":
            return 401, {}, b'{"error":"unauthorized"}'
        if self.fail is not None:
            return self.fail
        tag = etag_of(self.body)
        if request.headers.get("if-none-match") == tag:
            return 304, {"ETag": tag}, b""
        return 200, {"ETag": tag, "Content-Type": "application/json"}, self.body


@pytest.fixture
def fast(monkeypatch: pytest.MonkeyPatch) -> None:
    """Real polling threads poll every 50 ms instead of the 15 s minimum."""
    monkeypatch.setattr(_poll, "MIN_POLL_SECONDS", 0.05)
