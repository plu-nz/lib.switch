"""GitHub App authentication against a fake GitHub that verifies the RS256 JWT."""

from __future__ import annotations

import base64
import json
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

from conftest import SHA, FakeServer, Handler, Request, dumps, etag_of, rules_doc
from plunz_switch import Backend, GitHubApp, from_github

Serve = Callable[[Handler], FakeServer]
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
PEM = KEY.private_bytes(
    serialization.Encoding.PEM,
    serialization.PrivateFormat.TraditionalOpenSSL,  # PKCS#1, as GitHub issues
    serialization.NoEncryption(),
).decode()


def b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def check_jwt(header: str, now: float) -> dict[str, Any]:
    head, payload, signature = header.removeprefix("Bearer ").split(".")
    assert json.loads(b64d(head)) == {"alg": "RS256", "typ": "JWT"}
    KEY.public_key().verify(
        b64d(signature), f"{head}.{payload}".encode(), padding.PKCS1v15(), hashes.SHA256()
    )
    claims: dict[str, Any] = json.loads(b64d(payload))
    assert claims["iss"] == "123"
    assert claims["iat"] < now < claims["exp"] <= claims["iat"] + 600
    return claims


class FakeGitHub:
    def __init__(self, clock: list[float]) -> None:
        self.clock = clock
        self.body = dumps(rules_doc(opening_csv={"enabled": True, "rollout": 100}))
        self.minted = 0
        self.lookups = 0
        self.lifetime = 3600

    def respond(self, request: Request) -> tuple[int, dict[str, str], bytes]:
        auth = request.headers.get("authorization", "")
        if request.path == "/repos/plu-nz/ops.switch/installation":
            check_jwt(auth, self.clock[0])
            self.lookups += 1
            return 200, {}, b'{"id":77}'
        if request.path == "/app/installations/77/access_tokens":
            check_jwt(auth, self.clock[0])
            assert json.loads(request.body) == {
                "repositories": ["ops.switch"],
                "permissions": {"contents": "read"},
            }
            self.minted += 1
            expires = datetime.fromtimestamp(self.clock[0] + self.lifetime, UTC)
            body = {"token": f"ghs_{self.minted}", "expires_at": expires.isoformat()}
            return 201, {}, json.dumps(body).encode()
        if auth != f"Bearer ghs_{self.minted}":
            return 401, {}, b"{}"
        tag = etag_of(self.body)
        if request.headers.get("if-none-match") == tag:
            return 304, {"ETag": tag}, b""
        return 200, {"ETag": tag}, self.body


def test_app_auth_signs_a_jwt_finds_the_installation_and_caches_the_token(serve: Serve) -> None:
    clock = [1_800_000_000.0]
    github = FakeGitHub(clock)
    fake = serve(github.respond)
    app = GitHubApp(123, PEM, now=lambda: clock[0])
    backend = Backend(
        project="stock",
        environment="dev",
        defaults={},
        source=from_github("plu-nz/ops.switch", app=app, api_url=fake.url),
        autostart=False,
    )
    backend.refresh()
    backend.refresh()
    assert backend.is_enabled("opening_csv") is True
    assert (github.lookups, github.minted) == (1, 1)
    clock[0] += 3600 - 301  # 301 s left: still cached
    backend.refresh()
    assert github.minted == 1
    clock[0] += 2  # now within 5 minutes of the expiry
    backend.refresh()
    assert (github.lookups, github.minted) == (1, 2)


def test_a_401_drops_the_cached_installation_token(serve: Serve) -> None:
    clock = [1_800_000_000.0]
    github = FakeGitHub(clock)
    fake = serve(github.respond)
    app = GitHubApp("123", PEM.encode(), installation_id=77, now=lambda: clock[0])
    backend = Backend(
        project="stock",
        environment="dev",
        defaults={},
        source=from_github("plu-nz/ops.switch", app=app, api_url=fake.url),
        autostart=False,
    )
    backend.refresh()
    github.minted += 1  # GitHub revoked the token it had issued
    backend.refresh()  # 401, a new token is minted once and the request repeated
    assert backend.revision() == SHA
    assert github.lookups == 0
    assert github.minted == 3
    assert backend.is_enabled("opening_csv") is True


def test_app_failures_are_failures_not_exceptions(serve: Serve) -> None:
    fake = serve(lambda r: (404, {}, b"{}"))
    app = GitHubApp(123, PEM)
    backend = Backend(
        project="stock",
        environment="dev",
        defaults={"opening_csv": True},
        source=from_github("plu-nz/ops.switch", app=app, api_url=fake.url),
        autostart=False,
    )
    backend.refresh()
    assert backend.is_enabled("opening_csv") is True


def test_the_key_must_be_an_rsa_pem() -> None:
    with pytest.raises(ValueError, match=r"[Kk]ey|PEM|pem"):
        GitHubApp(1, "not a key")
    from cryptography.hazmat.primitives.asymmetric import ec

    ec_pem = ec.generate_private_key(ec.SECP256R1()).private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    with pytest.raises(ValueError, match="RSA"):
        GitHubApp(1, ec_pem)
