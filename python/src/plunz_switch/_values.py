"""Flag values: the kinds a default can have, and the match between a server value and a default."""

from __future__ import annotations

import math
from collections.abc import Mapping
from typing import Any

__all__ = ["FlagValue", "check_defaults", "kind_of", "resolve"]

#: What a flag can evaluate to: a boolean, or the value of a variant (never ``None``).
FlagValue = bool | str | int | float | dict[str, Any] | list[Any]


def kind_of(value: object) -> str | None:
    """``boolean``, ``string``, ``number``, ``array`` or ``object``, or ``None`` for anything else.

    ``int`` and ``float`` are one kind and a ``bool`` is never a number; ``None`` and non-finite
    floats have no kind."""
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, str):
        return "string"
    if isinstance(value, int):
        return "number"
    if isinstance(value, float):
        return "number" if math.isfinite(value) else None
    if isinstance(value, list):
        return "array"
    if isinstance(value, dict):
        return "object"
    return None


def check_defaults(defaults: Mapping[str, Any]) -> dict[str, Any]:
    """Copy ``defaults``; ``TypeError`` unless every value is a bool, str, number, dict or list."""
    for name, value in defaults.items():
        if kind_of(value) is None:
            raise TypeError(f"default of {name!r} must be a bool, str, int, float, dict or list")
    return dict(defaults)


def resolve(value: Any, default: Any) -> Any:
    """``value`` when its kind equals the default's, else the default."""
    return value if kind_of(value) == kind_of(default) else default
