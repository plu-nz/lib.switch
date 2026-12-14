"""The rules document that backends read (schema/rules.schema.json, version 1)."""

from __future__ import annotations

import json
import re
from typing import Any, NotRequired, TypedDict

RULES_SCHEMA_VERSION = 1
MAX_LIST_KEYS = 500

_REVISION_RE = re.compile(r"(?:[0-9a-f]{40}|local)")
PROJECT_RE = re.compile(r"[a-z][a-z0-9]{0,30}")
ENVIRONMENT_RE = PROJECT_RE
_FLAG_RE = re.compile(r"[a-z][a-z0-9_]{0,62}")
_LIST_KEY_RE = re.compile(r"[\x21-\x3F\x41-\x7E]{1,128}")

__all__ = ["RuleState", "Rules", "parse_rules", "parse_rules_text"]


class RuleState(TypedDict):
    enabled: bool
    rollout: int
    allow: NotRequired[list[str]]
    deny: NotRequired[list[str]]


class Rules(TypedDict):
    schemaVersion: int
    revision: str
    project: str
    environment: str
    flags: dict[str, RuleState]


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _list_problem(name: str, value: object) -> str | None:
    if not isinstance(value, list):
        return f"{name} must be an array"
    if len(value) > MAX_LIST_KEYS:
        return f"{name} holds more than {MAX_LIST_KEYS} keys"
    seen: set[str] = set()
    for key in value:
        if not isinstance(key, str) or _LIST_KEY_RE.fullmatch(key) is None:
            return f'{name} has a key that is not 1 to 128 printable ASCII characters without "@"'
        if key in seen:
            return f"{name} repeats a key"
        seen.add(key)
    return None


def _state_problem(state: object) -> str | None:
    if (
        not isinstance(state, dict)
        or not isinstance(state.get("enabled"), bool)
        or not _is_int(state.get("rollout"))
        or not 0 <= state["rollout"] <= 100
    ):
        return "not a valid state"
    for name in ("allow", "deny"):
        if name in state and (problem := _list_problem(name, state[name])):
            return problem
    if set(state.get("allow", ())) & set(state.get("deny", ())):
        return "a key is in both allow and deny"
    return None


def parse_rules(value: object) -> Rules:
    """Validate a rules document (version 1) and return it. Unknown top-level fields are ignored.

    Raises ``ValueError`` when it is invalid.
    """

    def fail(what: str) -> ValueError:
        return ValueError(f"invalid rules: {what}")

    if not isinstance(value, dict):
        raise fail("not an object")
    version = value.get("schemaVersion")
    if not _is_int(version) or version != RULES_SCHEMA_VERSION:
        raise fail(f"unsupported schemaVersion; expected {RULES_SCHEMA_VERSION}")
    for field, pattern in (
        ("revision", _REVISION_RE),
        ("project", PROJECT_RE),
        ("environment", ENVIRONMENT_RE),
    ):
        item = value.get(field)
        if not isinstance(item, str) or pattern.fullmatch(item) is None:
            raise fail(field)
    flags = value.get("flags")
    if not isinstance(flags, dict):
        raise fail("flags")
    for name, state in flags.items():
        if _FLAG_RE.fullmatch(name) is None:
            raise fail(f'flag name "{name}"')
        if problem := _state_problem(state):
            raise fail(f'state of "{name}": {problem}')
    rules: Rules = {
        "schemaVersion": RULES_SCHEMA_VERSION,
        "revision": value["revision"],
        "project": value["project"],
        "environment": value["environment"],
        "flags": flags,
    }
    return rules


def parse_rules_text(data: str | bytes) -> Rules:
    """Parse JSON text into validated rules. Raises ``ValueError`` on bad JSON or bad rules."""
    try:
        value: Any = json.loads(data)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError(f"invalid rules: not JSON ({error})") from error
    return parse_rules(value)
