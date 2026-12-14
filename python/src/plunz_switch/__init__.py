"""Python SDK for Switch, the PLUNZ feature-flag engine. Standard library only."""

from importlib.metadata import PackageNotFoundError, version

from ._app import GitHubApp
from ._values import FlagValue
from .backend import AsyncBackend, Backend
from .client import AsyncClient, Client
from .rollout import bucket, evaluate, is_enabled, is_valid_key, variant_name, variant_value
from .rules import MultivariateState, Rules, RuleState, parse_rules, parse_rules_text
from .sources import GitHubSource, ServerSource, from_github, from_server

try:
    __version__ = version("plunz-switch")
except PackageNotFoundError:  # pragma: no cover - running from a source tree
    __version__ = "0+unknown"

__all__ = [
    "AsyncBackend",
    "AsyncClient",
    "Backend",
    "Client",
    "FlagValue",
    "GitHubApp",
    "GitHubSource",
    "MultivariateState",
    "RuleState",
    "Rules",
    "ServerSource",
    "__version__",
    "bucket",
    "evaluate",
    "from_github",
    "from_server",
    "is_enabled",
    "is_valid_key",
    "parse_rules",
    "parse_rules_text",
    "variant_name",
    "variant_value",
]
