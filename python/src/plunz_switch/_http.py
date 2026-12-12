"""Blocking HTTP over urllib. Redirects are not followed, so credentials never leave the origin."""

from __future__ import annotations

import urllib.error
import urllib.request
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import IO, Any
from urllib.parse import urlsplit

MAX_BODY_BYTES = 32 * 1024 * 1024
USER_AGENT = "plunz-switch-python"


class TransportError(Exception):
    """The request did not produce an HTTP response (network, timeout, oversize body)."""


@dataclass(frozen=True)
class HttpResponse:
    status: int
    headers: Mapping[str, str]  # lower-case names
    body: bytes = b""


# (method, url, headers, body, timeout seconds) -> response. Injectable for tests.
Transport = Callable[[str, str, Mapping[str, str], bytes | None, float], HttpResponse]


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def check_url(url: str) -> str:
    if urlsplit(url).scheme not in ("http", "https"):
        raise ValueError("url must start with http:// or https://")
    return url


def _read(stream: IO[bytes]) -> bytes:
    body = stream.read(MAX_BODY_BYTES + 1)
    if len(body) > MAX_BODY_BYTES:
        raise TransportError("response body too large")
    return body


def urllib_transport(
    method: str, url: str, headers: Mapping[str, str], body: bytes | None, timeout: float
) -> HttpResponse:
    check_url(url)
    request = urllib.request.Request(  # noqa: S310 (scheme checked above)
        url, data=body, method=method, headers={"User-Agent": USER_AGENT, **headers}
    )
    try:
        with _OPENER.open(request, timeout=timeout) as response:
            return HttpResponse(
                response.status,
                {k.lower(): v for k, v in response.headers.items()},
                _read(response),
            )
    except urllib.error.HTTPError as error:
        try:
            payload = _read(error)
        finally:
            error.close()
        return HttpResponse(error.code, {k.lower(): v for k, v in error.headers.items()}, payload)
    except (urllib.error.URLError, OSError, ValueError) as error:
        raise TransportError(str(error)) from error


def header_safe(name: str, value: str) -> str:
    if not value or any(c in value for c in "\r\n\0"):
        raise ValueError(f"{name} must be a non-empty single-line string")
    return value
