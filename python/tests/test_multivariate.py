"""Multivariate flags: rules validation, ``get`` in client and backend modes, sync and asyncio."""

from __future__ import annotations

import asyncio
import copy
import json
from collections.abc import Callable
from typing import Any

import pytest

from conftest import SHA, FakeServer, Handler, Request, Rules, etag_of
from plunz_switch import AsyncBackend, AsyncClient, Backend, Client, from_server, parse_rules

SWS = "sws_" + "a" * 43
SWT = "swt_" + "a" * 43
Serve = Callable[[Handler], FakeServer]

LAYOUT: dict[str, Any] = {
    "type": "string",
    "variants": {"compact": "v2", "control": "v1"},
    "off": "control",
    "enabled": True,
    "split": {"compact": 50, "control": 50},
    "targets": {"compact": ["a"]},
}
BATCH: dict[str, Any] = {
    "type": "number",
    "variants": {"big": 2.5, "small": 10},
    "off": "small",
    "enabled": True,
    "serve": "big",
}
CONFIG: dict[str, Any] = {
    "type": "json",
    "variants": {"basic": {"a": True, "b": [1, 2]}, "full": [{"x": 1}, "y"]},
    "off": "basic",
    "enabled": True,
    "serve": "basic",
}


def doc(**extra: Any) -> dict[str, Any]:
    return {
        "schemaVersion": 1,
        "revision": SHA,
        "project": "stock",
        "environment": "dev",
        "flags": {"new_scanner": {"enabled": True, "rollout": 100}},
        "multivariate": {"checkout_layout": LAYOUT, "batch_size": BATCH, "layout_config": CONFIG},
        **extra,
    }


DEFAULTS: dict[str, Any] = {
    "new_scanner": False,
    "checkout_layout": "v1",
    "batch_size": 1,
    "layout_config": {},
}


class TestRules:
    def test_valid_document_parses_and_keeps_the_member(self) -> None:
        rules = parse_rules(doc())
        assert set(rules["multivariate"]) == {"checkout_layout", "batch_size", "layout_config"}

    def test_a_document_without_the_member_is_valid(self) -> None:
        plain = doc()
        del plain["multivariate"]
        assert "multivariate" not in parse_rules(plain)

    def test_unknown_top_level_members_are_still_ignored(self) -> None:
        assert parse_rules(doc(future={"a": 1}))["revision"] == SHA

    @pytest.mark.parametrize(
        "patch",
        [
            {"type": "boolean"},
            {"off": "nope"},
            {"off": None},
            {"variants": {"only": "x"}, "off": "only", "split": None, "serve": "only"},
            {"split": {"compact": 50, "control": 40}},
            {"split": {"compact": 50, "control": 50}, "serve": "control"},
            {"split": None, "targets": None},
            {"targets": {"compact": ["a"], "control": ["a"]}},
            {"rollout": 100},
            {"variants": {"compact": 1, "control": 2}},
            {"split": {"compact": 101}},
            {"split": {"compact": True, "control": 99}},
            {"serve": "nope", "split": None},
            {"targets": {"nope": ["a"]}},
        ],
    )
    def test_invalid_states_are_refused(self, patch: dict[str, Any]) -> None:
        bad = copy.deepcopy(doc())
        state = bad["multivariate"]["checkout_layout"]
        for name, value in patch.items():
            if value is None:
                state.pop(name, None)
            else:
                state[name] = value
        with pytest.raises(ValueError, match="invalid rules"):
            parse_rules(bad)

    def test_a_name_in_both_flags_and_multivariate_is_refused(self) -> None:
        bad = doc()
        bad["flags"]["checkout_layout"] = {"enabled": True, "rollout": 100}
        with pytest.raises(ValueError, match="both flags and multivariate"):
            parse_rules(bad)

    def test_number_variants_are_finite_and_never_booleans(self) -> None:
        for value in (True, float("inf"), "1"):
            bad = copy.deepcopy(doc())
            bad["multivariate"]["batch_size"]["variants"]["big"] = value
            with pytest.raises(ValueError, match="invalid rules"):
                parse_rules(bad)

    def test_string_and_json_limits(self) -> None:
        bad = copy.deepcopy(doc())
        bad["multivariate"]["checkout_layout"]["variants"]["compact"] = "x" * 1001
        with pytest.raises(ValueError, match="longer than 1000"):
            parse_rules(bad)
        bad = copy.deepcopy(doc())
        bad["multivariate"]["layout_config"]["variants"]["full"] = [100] * 1400
        with pytest.raises(ValueError, match="4096 bytes"):
            parse_rules(bad)


def rules_backend(serve: Serve, rules: Rules, **kw: Any) -> tuple[Backend, FakeServer]:
    fake = serve(rules.respond)
    backend = Backend(
        project="stock",
        environment="dev",
        defaults=kw.pop("defaults", DEFAULTS),
        source=from_server(fake.url, SWS),
        poll_seconds=3600,
        **kw,
    )
    return backend, fake


class TestBackendGet:
    def test_evaluates_every_kind_locally(self, serve: Serve) -> None:
        backend, _ = rules_backend(serve, Rules(doc(), SWS))
        with backend:
            assert backend.wait_ready(5)
            assert backend.get("checkout_layout", "a") == "v2"  # targeted
            assert backend.get("checkout_layout") == "v1"  # a split without a key serves off
            assert backend.get("batch_size") == 2.5
            assert backend.get("layout_config") == {"a": True, "b": [1, 2]}
            assert backend.get("new_scanner") is True
            assert backend.get("checkout_layout", "has space") == "v1"  # an invalid key is no key

    def test_defaults_before_rules_and_for_unknown_flags(self, serve: Serve) -> None:
        rules = Rules(doc(), SWS)
        rules.fail = (500, {}, b"no")
        backend, _ = rules_backend(serve, rules)
        with backend:
            assert backend.wait_ready(5)
            assert backend.revision() is None
            assert backend.get("checkout_layout", "a") == "v1"
            assert backend.get("batch_size") == 1
            assert backend.get("unknown") is False
        ok, _ = rules_backend(serve, Rules(doc(), SWS))
        with ok:
            assert ok.wait_ready(5)
            assert ok.get("unknown") is False

    def test_a_kind_mismatch_returns_the_default(self, serve: Serve) -> None:
        backend, _ = rules_backend(
            serve,
            Rules(doc(), SWS),
            defaults={"checkout_layout": 5, "new_scanner": "x", "batch_size": True},
        )
        with backend:
            assert backend.wait_ready(5)
            assert backend.get("checkout_layout", "a") == 5
            assert backend.get("new_scanner") == "x"
            assert backend.get("batch_size") is True  # a bool is never a number

    def test_int_and_float_are_one_kind(self, serve: Serve) -> None:
        backend, _ = rules_backend(serve, Rules(doc(), SWS), defaults={"batch_size": 7})
        with backend:
            assert backend.wait_ready(5)
            assert backend.get("batch_size") == 2.5

    def test_is_enabled_reads_boolean_flags_only(self, serve: Serve) -> None:
        backend, _ = rules_backend(serve, Rules(doc(), SWS))
        with backend:
            assert backend.wait_ready(5)
            assert backend.is_enabled("new_scanner") is True
            # the default is not a boolean
            assert backend.is_enabled("checkout_layout", "a") is False
        flagged, _ = rules_backend(serve, Rules(doc(), SWS), defaults={"checkout_layout": True})
        with flagged:
            assert flagged.wait_ready(5)
            assert flagged.is_enabled("checkout_layout", "a") is True  # the boolean default

    def test_defaults_must_be_json_kinds(self, serve: Serve) -> None:
        fake = serve(Rules(doc(), SWS).respond)
        with pytest.raises(TypeError):
            Backend(
                project="stock",
                environment="dev",
                defaults={"x": None},  # type: ignore[dict-item]
                source=from_server(fake.url, SWS),
                autostart=False,
            )

    def test_the_initial_document_works_offline(self) -> None:
        backend = Backend(
            project="stock",
            environment="dev",
            defaults=DEFAULTS,
            source=from_server("http://127.0.0.1:1", SWS),
            initial=json.dumps(doc()),
            autostart=False,
        )
        assert backend.get("checkout_layout", "a") == "v2"


def flags_server(serve: Serve, flags: dict[str, Any]) -> FakeServer:
    def respond(request: Request) -> tuple[int, dict[str, str], bytes]:
        if request.headers.get("authorization") != f"Bearer {SWT}":
            return 401, {}, b'{"error":"unauthorized"}'
        body = json.dumps({"flags": flags, "revision": SHA}, separators=(",", ":")).encode()
        tag = f'W/"{etag_of(body)[1:33]}"'
        if request.headers.get("if-none-match") == tag:
            return 304, {"ETag": tag}, b""
        return 200, {"ETag": tag}, body

    return serve(respond)


SERVED: dict[str, Any] = {
    "on": True,
    "layout": "v2",
    "size": 2.5,
    "config": {"a": 1},
    "list": [1, 2],
    "gone": None,
}


class TestClientGet:
    def test_returns_values_whose_kind_matches_the_default(self, serve: Serve) -> None:
        fake = flags_server(serve, SERVED)
        client = Client(
            url=fake.url,
            token=SWT,
            defaults={"on": False, "layout": "v1", "size": 10, "config": {}, "list": [], "x": "d"},
            autostart=False,
        )
        assert client.get("layout") == "v1"  # defaults before the first answer
        client.refresh()
        assert client.get("on") is True
        assert client.get("layout") == "v2"
        assert client.get("size") == 2.5
        assert client.get("config") == {"a": 1}
        assert client.get("list") == [1, 2]
        assert client.get("x") == "d"
        assert client.get("unlisted") is False
        client.refresh()  # 304
        assert client.get("layout") == "v2"

    def test_a_kind_mismatch_and_null_return_the_default(self, serve: Serve) -> None:
        fake = flags_server(
            serve,
            {"on": "yes", "layout": 5, "size": True, "config": [1], "list": {"a": 1}, "gone": None},
        )
        client = Client(
            url=fake.url,
            token=SWT,
            defaults={
                "on": False,
                "layout": "v1",
                "size": 10,
                "config": {},
                "list": [],
                "gone": "d",
            },
            autostart=False,
        )
        client.refresh()
        assert [client.get(n) for n in ("on", "layout", "size", "config", "list", "gone")] == [
            False,
            "v1",
            10,
            {},
            [],
            "d",
        ]

    def test_is_enabled_reads_booleans_only(self, serve: Serve) -> None:
        fake = flags_server(serve, SERVED)
        client = Client(
            url=fake.url, token=SWT, defaults={"on": False, "layout": True}, autostart=False
        )
        client.refresh()
        assert client.is_enabled("on") is True
        assert client.is_enabled("layout") is True  # the server value is not a boolean: the default
        assert client.is_enabled("size") is False

    def test_defaults_must_be_json_kinds(self) -> None:
        with pytest.raises(TypeError):
            Client(url="https://s.example", token=SWT, defaults={"x": None}, autostart=False)  # type: ignore[dict-item]


def test_async_backend_and_client_get(serve: Serve) -> None:
    rules_fake = serve(Rules(doc(), SWS).respond)
    flags_fake = flags_server(serve, SERVED)

    async def main() -> None:
        async with AsyncBackend(
            project="stock",
            environment="dev",
            defaults=DEFAULTS,
            source=from_server(rules_fake.url, SWS),
            poll_seconds=3600,
        ) as backend:
            await asyncio.wait_for(backend.ready(), 5)
            assert backend.get("checkout_layout", "a") == "v2"
            assert backend.get("layout_config") == {"a": True, "b": [1, 2]}
        async with AsyncClient(
            url=flags_fake.url, token=SWT, defaults={"layout": "v1", "size": 1}, poll_seconds=3600
        ) as client:
            await asyncio.wait_for(client.ready(), 5)
            assert client.get("layout") == "v2"
            assert client.get("size") == 2.5

    asyncio.run(main())
