"""Where a backend reads its rules: the snapshot branch on GitHub, or the flag server."""

from __future__ import annotations

import re
from collections.abc import Callable
from typing import Protocol
from urllib.parse import quote

from ._app import GitHubApp
from ._http import HttpResponse, Transport, check_url, header_safe

DEFAULT_BRANCH = "switch-snapshot"
GITHUB_API = "https://api.github.com"
_REPOSITORY_RE = re.compile(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+")
_BRANCH_RE = re.compile(r"[A-Za-z0-9_./-]+")

__all__ = [
    "DEFAULT_BRANCH",
    "GitHubSource",
    "RulesSource",
    "ServerSource",
    "from_github",
    "from_server",
]


class RulesSource(Protocol):
    """Fetches the rules document of one project and environment, conditionally."""

    def fetch(
        self, transport: Transport, project: str, environment: str, etag: str | None, timeout: float
    ) -> HttpResponse: ...


class ServerSource:
    """``GET <url>/v1/rules`` with a server token (``sws_``)."""

    def __init__(self, url: str, token: str) -> None:
        self.url = check_url(url).rstrip("/")
        if not token.startswith("sws_"):
            raise ValueError("token must be a server token starting with sws_")
        self._token = header_safe("token", token)

    def fetch(
        self, transport: Transport, project: str, environment: str, etag: str | None, timeout: float
    ) -> HttpResponse:
        headers = {"Authorization": f"Bearer {self._token}", "Accept": "application/json"}
        if etag:
            headers["If-None-Match"] = etag
        return transport("GET", f"{self.url}/v1/rules", headers, None, timeout)


class GitHubSource:
    """The contents API, raw, on the snapshot branch at ``<project>/<env>.json``."""

    def __init__(
        self,
        repository: str,
        *,
        branch: str = DEFAULT_BRANCH,
        token: str | Callable[[], str] | None = None,
        app: GitHubApp | None = None,
        api_url: str = GITHUB_API,
    ) -> None:
        if _REPOSITORY_RE.fullmatch(repository) is None:
            raise ValueError("repository must look like owner/name")
        if _BRANCH_RE.fullmatch(branch) is None:
            raise ValueError("invalid branch name")
        if (token is None) == (app is None):
            raise ValueError("give exactly one of token or app")
        if isinstance(token, str):
            header_safe("token", token)
        self.repository = repository
        self.branch = branch
        self.api_url = check_url(api_url).rstrip("/")
        self._token = token
        self._app = app

    def _bearer(self, transport: Transport, timeout: float) -> str:
        if self._app is not None:
            return self._app.token(transport, self.api_url, self.repository, timeout)
        token = self._token() if callable(self._token) else self._token
        assert token is not None  # noqa: S101 (constructor guarantees it)
        return header_safe("token", token)

    def fetch(
        self, transport: Transport, project: str, environment: str, etag: str | None, timeout: float
    ) -> HttpResponse:
        headers = {
            "Authorization": f"Bearer {self._bearer(transport, timeout)}",
            "Accept": "application/vnd.github.raw+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        if etag:
            headers["If-None-Match"] = etag
        url = (
            f"{self.api_url}/repos/{self.repository}/contents/{project}/{environment}.json"
            f"?ref={quote(self.branch, safe='/')}"
        )
        response = transport("GET", url, headers, None, timeout)
        if response.status == 401 and self._app is not None:
            # revoked or expired early: mint a new installation token, once
            self._app.invalidate()
            headers["Authorization"] = f"Bearer {self._bearer(transport, timeout)}"
            response = transport("GET", url, headers, None, timeout)
        return response


def from_server(url: str, token: str) -> ServerSource:
    """Read ``/v1/rules`` from the flag server at ``url`` with a server token."""
    return ServerSource(url, token)


def from_github(
    repository: str,
    *,
    branch: str = DEFAULT_BRANCH,
    token: str | Callable[[], str] | None = None,
    app: GitHubApp | None = None,
    api_url: str = GITHUB_API,
) -> GitHubSource:
    """Read the rules from the snapshot branch of ``owner/name``, with a token or a backend App."""
    return GitHubSource(repository, branch=branch, token=token, app=app, api_url=api_url)
