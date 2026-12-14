"""The rules document that backends read (schema/rules.schema.json, version 1)."""

from __future__ import annotations

import json
import math
import re
from typing import Any, NotRequired, TypedDict

RULES_SCHEMA_VERSION = 1
MAX_LIST_KEYS = 500

_REVISION_RE = re.compile(r"(?:[0-9a-f]{40}|local)")
PROJECT_RE = re.compile(r"[a-z][a-z0-9]{0,30}")
ENVIRONMENT_RE = PROJECT_RE
_FLAG_RE = re.compile(r"[a-z][a-z0-9_]{0,62}")
_LIST_KEY_RE = re.compile(r"[\x21-\x3F\x41-\x7E]{1,128}")
_VARIANT_RE = re.compile(r"[a-z][a-z0-9_]{0,30}")
MIN_VARIANTS = 2
MAX_VARIANTS = 20
MAX_STRING_VARIANT_LENGTH = 1000
MAX_JSON_VARIANT_BYTES = 4096
_MULTIVARIATE_TYPES = ("string", "number", "json")
_MULTIVARIATE_MEMBERS = ("type", "variants", "off", "enabled", "serve", "split", "targets")

__all__ = ["MultivariateState", "RuleState", "Rules", "parse_rules", "parse_rules_text"]


class RuleState(TypedDict):
    enabled: bool
    rollout: int
    allow: NotRequired[list[str]]
    deny: NotRequired[list[str]]


class MultivariateState(TypedDict):
    """The state of a string, number or json flag, self-contained (0.9)."""

    type: str
    variants: dict[str, Any]
    off: str
    enabled: bool
    serve: NotRequired[str]
    split: NotRequired[dict[str, int]]
    targets: NotRequired[dict[str, list[str]]]


class Rules(TypedDict):
    schemaVersion: int
    revision: str
    project: str
    environment: str
    flags: dict[str, RuleState]
    multivariate: NotRequired[dict[str, MultivariateState]]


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


def _variant_value_problem(kind: str, name: str, value: object) -> str | None:
    if kind == "string":
        if not isinstance(value, str):
            return f'variant "{name}" must be a string'
        if len(value) > MAX_STRING_VARIANT_LENGTH:
            return f'variant "{name}" is longer than {MAX_STRING_VARIANT_LENGTH} characters'
        return None
    if kind == "number":
        if isinstance(value, bool) or not isinstance(value, int | float):
            return f'variant "{name}" must be a number'
        if not math.isfinite(value):
            return f'variant "{name}" must be a finite number'
        return None
    if not isinstance(value, dict | list):
        return f'variant "{name}" must be a JSON object or array'
    size = len(json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode())
    if size > MAX_JSON_VARIANT_BYTES:
        return f'variant "{name}" is larger than {MAX_JSON_VARIANT_BYTES} bytes in compact form'
    return None


def _multivariate_problem(state: object) -> str | None:
    """The first problem of a multivariate state (worded like the TypeScript validator), or None."""
    if not isinstance(state, dict):
        return "not a valid multivariate state"
    kind = state.get("type")
    if not isinstance(kind, str) or kind not in _MULTIVARIATE_TYPES:
        return "type must be one of string, number, json"
    for member in state:
        if member in ("rollout", "allow", "deny"):
            return f"a multivariate state cannot have {member}"
        if member not in _MULTIVARIATE_MEMBERS:
            return f'unknown member "{member}"'
    if not isinstance(state.get("enabled"), bool):
        return "enabled must be a boolean"
    variants = state.get("variants")
    if not isinstance(variants, dict):
        return "variants must be an object"
    if not MIN_VARIANTS <= len(variants) <= MAX_VARIANTS:
        return f"variants must hold {MIN_VARIANTS} to {MAX_VARIANTS} entries"
    for name, value in variants.items():
        if _VARIANT_RE.fullmatch(name) is None:
            return f'variant name "{name}" is not valid'
        if problem := _variant_value_problem(kind, name, value):
            return problem
    off = state.get("off")
    if not isinstance(off, str) or off not in variants:
        return "off must name a variant"
    serve = state.get("serve")
    split = state.get("split")
    if serve is not None and (not isinstance(serve, str) or serve not in variants):
        return "serve must name a variant"
    if serve is not None and split is not None:
        return "a state cannot have both serve and split"
    if state["enabled"] and serve is None and split is None:
        return "an enabled state needs serve or split"
    if split is not None:
        if not isinstance(split, dict):
            return "split must map variant names to weights"
        for name, weight in split.items():
            if name not in variants:
                return f'split names "{name}", which is not a variant'
            if not _is_int(weight) or not 0 <= weight <= 100:
                return f'split weight of "{name}" must be an integer from 0 to 100'
        if sum(split.values()) != 100:
            return "split weights must sum to 100"
    targets = state.get("targets")
    if targets is not None:
        if not isinstance(targets, dict):
            return "targets must map variant names to key lists"
        owner: dict[str, str] = {}
        for name, keys in targets.items():
            if name not in variants:
                return f'targets names "{name}", which is not a variant'
            if problem := _list_problem(f"targets.{name}", keys):
                return problem
            for key in keys:
                if owner.setdefault(key, name) != name:
                    return f'a key is targeted at both "{owner[key]}" and "{name}"'
        if len(owner) > MAX_LIST_KEYS:
            return f"targets hold more than {MAX_LIST_KEYS} keys"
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
    multivariate = value.get("multivariate")
    if multivariate is not None:
        if not isinstance(multivariate, dict):
            raise fail("multivariate")
        for name, state in multivariate.items():
            if _FLAG_RE.fullmatch(name) is None:
                raise fail(f'flag name "{name}"')
            if name in flags:
                raise fail(f'"{name}" is in both flags and multivariate')
            if problem := _multivariate_problem(state):
                raise fail(f'state of "{name}": {problem}')
        rules["multivariate"] = multivariate
    return rules


def parse_rules_text(data: str | bytes) -> Rules:
    """Parse JSON text into validated rules. Raises ``ValueError`` on bad JSON or bad rules."""
    try:
        value: Any = json.loads(data)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError(f"invalid rules: not JSON ({error})") from error
    return parse_rules(value)
