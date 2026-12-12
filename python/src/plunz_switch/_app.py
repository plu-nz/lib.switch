"""GitHub App authentication for the GitHub source (needs the ``github-app`` extra)."""

from __future__ import annotations

import base64
import json
import threading
import time
from collections.abc import Callable
from datetime import datetime
from typing import Any
from urllib.parse import quote

from ._http import HttpResponse, Transport

_REFRESH_BEFORE_SECONDS = 300.0
_API_VERSION = "2022-11-28"


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


class GitHubApp:
    """A backend GitHub App: its id, its private key (PEM), and optionally its installation id.

    Without ``installation_id`` it is found with ``GET /repos/{repository}/installation``.
    Needs ``pip install "plunz-switch[github-app]"``.
    """

    def __init__(
        self,
        app_id: int | str,
        private_key: str | bytes,
        installation_id: int | str | None = None,
        *,
        now: Callable[[], float] = time.time,
    ) -> None:
        try:
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.primitives.asymmetric import rsa
        except ImportError as error:
            raise ImportError(
                'GitHub App authentication needs the extra: pip install "plunz-switch[github-app]"'
            ) from error
        pem = private_key.encode() if isinstance(private_key, str) else private_key
        key = serialization.load_pem_private_key(pem, password=None)
        if not isinstance(key, rsa.RSAPrivateKey):
            raise ValueError("the GitHub App private key must be an RSA key")
        self.app_id = str(app_id)
        self._key = key
        self._installation_id = None if installation_id is None else str(installation_id)
        self._now = now
        self._lock = threading.Lock()
        self._token: str | None = None
        self._expires = 0.0

    def jwt(self) -> str:
        """An RS256 JSON Web Token for the App, valid for 9 minutes (GitHub allows 10)."""
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import padding

        now = int(self._now())
        header = _b64(json.dumps({"alg": "RS256", "typ": "JWT"}, separators=(",", ":")).encode())
        claims = {"iat": now - 60, "exp": now + 540, "iss": self.app_id}
        payload = _b64(json.dumps(claims, separators=(",", ":")).encode())
        signing_input = f"{header}.{payload}".encode("ascii")
        signature = self._key.sign(signing_input, padding.PKCS1v15(), hashes.SHA256())
        return f"{header}.{payload}.{_b64(signature)}"

    def invalidate(self) -> None:
        with self._lock:
            self._token = None

    def token(self, transport: Transport, api_url: str, repository: str, timeout: float) -> str:
        """The installation token, cached until 5 minutes before it expires."""
        with self._lock:
            if self._token is not None and self._now() < self._expires - _REFRESH_BEFORE_SECONDS:
                return self._token
            headers = {
                "Authorization": f"Bearer {self.jwt()}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": _API_VERSION,
            }
            if self._installation_id is None:
                found = self._json(
                    transport(
                        "GET", f"{api_url}/repos/{repository}/installation", headers, None, timeout
                    ),
                    200,
                )
                self._installation_id = str(found["id"])
            body = json.dumps(
                {"repositories": [repository.split("/", 1)[1]], "permissions": {"contents": "read"}}
            ).encode()
            created = self._json(
                transport(
                    "POST",
                    f"{api_url}/app/installations/{quote(self._installation_id, safe='')}"
                    "/access_tokens",
                    {**headers, "Content-Type": "application/json"},
                    body,
                    timeout,
                ),
                201,
            )
            token = created["token"]
            expires_at = datetime.fromisoformat(created["expires_at"])
            if not isinstance(token, str) or not token:
                raise ValueError("GitHub returned no installation token")
            self._token = token
            self._expires = expires_at.timestamp()
            return token

    @staticmethod
    def _json(response: HttpResponse, expected: int) -> dict[str, Any]:
        if response.status != expected:
            raise RuntimeError(f"GitHub App authentication failed with HTTP {response.status}")
        value = json.loads(response.body)
        if not isinstance(value, dict):
            raise ValueError("unexpected GitHub response")
        return value
