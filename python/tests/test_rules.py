from __future__ import annotations

import copy
from typing import Any

import pytest

from conftest import rules_doc
from plunz_switch import parse_rules, parse_rules_text


def with_state(**state: Any) -> dict[str, Any]:
    return rules_doc(a_flag={"enabled": True, "rollout": 100, **state})


def test_accepts_a_valid_document_and_unknown_top_level_fields() -> None:
    doc = rules_doc()
    doc["future"] = 1
    assert parse_rules(doc)["flags"]["opening_csv"]["rollout"] == 100


@pytest.mark.parametrize(
    "mutate",
    [
        lambda d: d.update(schemaVersion=2),
        lambda d: d.update(schemaVersion=True),
        lambda d: d.update(revision="abc"),
        lambda d: d.update(project="Stock"),
        lambda d: d.update(environment=""),
        lambda d: d.update(flags=[]),
        lambda d: d["flags"].update({"Bad": {"enabled": True, "rollout": 1}}),
        lambda d: d["flags"].update(x={"enabled": 1, "rollout": 1}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": 101}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": True}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": 5.0}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": 5, "allow": "a"}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": 5, "allow": ["a", "a"]}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": 5, "deny": ["a@b"]}),
        lambda d: d["flags"].update(x={"enabled": True, "rollout": 5, "deny": [""]}),
        lambda d: d["flags"].update(
            x={"enabled": True, "rollout": 5, "deny": [f"k{i}" for i in range(501)]}
        ),
        lambda d: d["flags"].update(
            x={"enabled": True, "rollout": 5, "allow": ["a"], "deny": ["a"]}
        ),
    ],
)
def test_rejects_invalid_documents(mutate: Any) -> None:
    doc = copy.deepcopy(rules_doc())
    mutate(doc)
    with pytest.raises(ValueError, match="invalid rules"):
        parse_rules(doc)


def test_rejects_bad_json_and_non_objects() -> None:
    for text in (b"{", b"\xff", b"[]", b"null"):
        with pytest.raises(ValueError, match="invalid rules"):
            parse_rules_text(text)


def test_accepts_lists() -> None:
    parsed = parse_rules(with_state(allow=["a"], deny=["b"]))
    assert parsed["flags"]["a_flag"]["allow"] == ["a"]
