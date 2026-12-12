"""The shared vectors (test/vectors.json), the same ones the server and the TypeScript SDK pass."""

from __future__ import annotations

from typing import Any

import pytest

from conftest import VECTORS
from plunz_switch import bucket, evaluate, is_enabled, parse_rules_text

LISTS: list[dict[str, Any]] = VECTORS["lists"]


@pytest.mark.parametrize("case", VECTORS["buckets"], ids=lambda c: f"{c['flag']}:{c['key']}")
def test_bucket(case: dict[str, Any]) -> None:
    assert bucket(case["flag"], case["key"]) == case["bucket"]


@pytest.mark.parametrize("case", LISTS, ids=lambda c: c["note"])
def test_lists(case: dict[str, Any]) -> None:
    assert is_enabled(case["flag"], case["state"], case["key"]) is case["enabled"]


def test_there_are_list_cases() -> None:
    assert len(LISTS) >= 10


def test_rules_document_parses_and_evaluates() -> None:
    rules = parse_rules_text(VECTORS["rules"]["text"])
    assert rules["revision"] == "0123456789abcdef0123456789abcdef01234567"
    assert evaluate(rules["flags"], "a") == {"new_scanner": True, "opening_csv": True}
    assert evaluate(rules["flags"], "b") == {"new_scanner": False, "opening_csv": True}
    assert evaluate(rules["flags"]) == {"new_scanner": False, "opening_csv": True}
