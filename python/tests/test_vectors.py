"""The shared vectors (test/vectors.json), the same ones the server and the TypeScript SDK pass."""

from __future__ import annotations

from typing import Any

import pytest

from conftest import VECTORS
from plunz_switch import (
    bucket,
    evaluate,
    is_enabled,
    parse_rules_text,
    variant_name,
    variant_value,
)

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


MULTIVARIATE: list[dict[str, Any]] = VECTORS["multivariate"]


@pytest.mark.parametrize("case", MULTIVARIATE, ids=lambda c: c["note"])
def test_multivariate(case: dict[str, Any]) -> None:
    key = case.get("key")
    assert variant_name(case["flag"], case["state"], key) == case["variant"]
    assert variant_value(case["flag"], case["state"], key) == case["value"]


def test_there_are_multivariate_cases() -> None:
    assert len(MULTIVARIATE) >= 25


def test_multivariate_instance_rules_parse_and_evaluate() -> None:
    instance = VECTORS["multivariateInstance"]
    rules = parse_rules_text(instance["rules"]["text"])
    assert list(rules["flags"]) == ["new_scanner"]
    states = rules["multivariate"]
    values = {name: variant_value(name, state, instance["key"]) for name, state in states.items()}
    assert values == {
        "batch_size": 2.5,
        "checkout_layout": "v2",
        "layout_config": {"a": True, "b": [1, 2]},
    }
    # The same states without a key: a split serves off.
    assert variant_value("checkout_layout", states["checkout_layout"]) == "v1"
