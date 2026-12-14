"""Rollout evaluation, shared with the server and the TypeScript SDK (see docs/contract.md)."""

from __future__ import annotations

import hashlib
import re
from collections.abc import Mapping
from typing import Any

_KEY_RE = re.compile(r"[\x21-\x7E]{1,128}")

__all__ = ["bucket", "evaluate", "is_enabled", "is_valid_key", "variant_name", "variant_value"]


def is_valid_key(key: object) -> bool:
    """True for a rollout key: 1 to 128 printable ASCII characters."""
    return isinstance(key, str) and _KEY_RE.fullmatch(key) is not None


def bucket(flag: str, key: str) -> int:
    """Stable bucket 0 to 99: first 4 bytes of SHA-256(flag + ":" + key), big-endian, mod 100."""
    digest = hashlib.sha256(f"{flag}:{key}".encode()).digest()
    return int.from_bytes(digest[:4], "big") % 100


def is_enabled(flag: str, state: Mapping[str, Any], key: str | None = None) -> bool:
    """Evaluate one flag state.

    A disabled flag is false; a key in ``deny`` is false; a key in ``allow`` is true; otherwise
    true iff ``rollout`` is 100, or a key is present and its bucket is below ``rollout``.
    Without a key the lists do not apply.
    """
    if not state["enabled"]:
        return False
    if key is not None:
        if key in state.get("deny", ()):
            return False
        if key in state.get("allow", ()):
            return True
    rollout = state["rollout"]
    if rollout == 100:
        return True
    if key is None:
        return False
    return bucket(flag, key) < int(rollout)


def variant_name(flag: str, state: Mapping[str, Any], key: str | None = None) -> str:
    """The variant a multivariate state serves (see docs/contract.md, "Flag types").

    A disabled state serves ``off``; a key in ``targets[v]`` serves ``v``; a ``split`` serves
    ``off`` without a key and otherwise the first variant, in ascending code-point order of the
    names, whose cumulative weight exceeds the key's bucket; else ``serve``.
    """
    if not state["enabled"]:
        return str(state["off"])
    targets = state.get("targets")
    if key is not None and targets:
        for name in sorted(targets):
            if key in targets[name]:
                return str(name)
    split = state.get("split")
    if split is not None:
        if key is None:
            return str(state["off"])
        slot = bucket(flag, key)
        cumulative = 0
        for name in sorted(split):
            cumulative += int(split[name])
            if cumulative > slot:
                return str(name)
        return str(state["off"])
    return str(state.get("serve", state["off"]))


def variant_value(flag: str, state: Mapping[str, Any], key: str | None = None) -> Any:
    """The value a multivariate state evaluates to: the value of the variant, never its name."""
    return state["variants"][variant_name(flag, state, key)]


def evaluate(flags: Mapping[str, Mapping[str, Any]], key: str | None = None) -> dict[str, bool]:
    """Evaluate every flag of one project and environment. Result keys are sorted."""
    return {name: is_enabled(name, flags[name], key) for name in sorted(flags)}
