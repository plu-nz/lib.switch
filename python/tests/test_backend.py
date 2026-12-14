from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

import pytest

from conftest import SHA, SHA2, FakeServer, Handler, Rules, rules_doc
from plunz_switch import Backend, from_github, from_server

SWS = "sws_" + "a" * 43
DEFAULTS = {"opening_csv": False, "new_scanner": True}

Serve = Callable[[Handler], FakeServer]


def server_backend(serve: Serve, rules: Rules, **kw: Any) -> tuple[Backend, FakeServer]:
    fake = serve(rules.respond)
    backend = Backend(
        project="stock",
        environment="dev",
        defaults=DEFAULTS,
        source=from_server(fake.url, SWS),
        poll_seconds=kw.pop("poll_seconds", 3600),
        **kw,
    )
    return backend, fake


def wait_for(predicate: Callable[[], bool], timeout: float = 5.0) -> None:
    end = time.monotonic() + timeout
    while not predicate():
        assert time.monotonic() < end, "timed out"
        time.sleep(0.01)


def test_server_source_evaluates_locally(serve: Serve, fast: None) -> None:
    rules = Rules(
        rules_doc(
            opening_csv={"enabled": True, "rollout": 0, "allow": ["vip"], "deny": ["bad"]},
            new_scanner={"enabled": True, "rollout": 41},
        ),
        SWS,
    )
    backend, fake = server_backend(serve, rules)
    with backend:
        assert backend.wait_ready(5)
        assert backend.revision() == SHA
        assert backend.is_enabled("opening_csv") is False
        assert backend.is_enabled("opening_csv", "vip") is True
        assert backend.is_enabled("opening_csv", "bad") is False
        assert backend.is_enabled("new_scanner", "a") is True  # bucket 40 < 41
        assert backend.is_enabled("new_scanner") is False  # partial rollout needs a key
        assert backend.is_enabled("new_scanner", "has space") is False  # invalid key: no key
        assert backend.is_enabled("unknown") is False
    request = fake.requests[0]
    assert (request.method, request.path) == ("GET", "/v1/rules")
    assert request.headers["authorization"] == f"Bearer {SWS}"


def test_no_rules_yet_answers_from_defaults(serve: Serve) -> None:
    rules = Rules(rules_doc(), SWS)
    backend, _ = server_backend(serve, rules, autostart=False)
    assert backend.revision() is None
    assert backend.is_enabled("new_scanner") is True
    assert backend.is_enabled("opening_csv") is False


def test_flag_missing_from_the_rules_uses_its_default(serve: Serve, fast: None) -> None:
    rules = Rules(rules_doc(opening_csv={"enabled": True, "rollout": 100}), SWS)
    backend, _ = server_backend(serve, rules)
    with backend:
        assert backend.wait_ready(5)
        assert backend.is_enabled("new_scanner") is True


def test_refresh_uses_etag_and_picks_up_changes(serve: Serve) -> None:
    rules = Rules(rules_doc(opening_csv={"enabled": True, "rollout": 100}), SWS)
    backend, fake = server_backend(serve, rules, autostart=False)
    changes: list[int] = []
    unsubscribe = backend.subscribe(lambda: changes.append(1))
    backend.refresh()
    backend.refresh()  # 304
    assert fake.requests[1].headers["if-none-match"]
    assert changes == [1]
    rules.set(rules_doc(SHA2, opening_csv={"enabled": False, "rollout": 100}))
    backend.refresh()
    assert backend.revision() == SHA2
    assert backend.is_enabled("opening_csv") is False
    assert changes == [1, 1]
    unsubscribe()
    rules.set(rules_doc(SHA, opening_csv={"enabled": True, "rollout": 100}))
    backend.refresh()
    assert changes == [1, 1]


def test_failures_keep_the_last_good_rules(serve: Serve) -> None:
    rules = Rules(rules_doc(opening_csv={"enabled": True, "rollout": 100}), SWS)
    backend, _ = server_backend(serve, rules, autostart=False)
    backend.refresh()
    for failure in (
        (500, {}, b""),
        (429, {"Retry-After": "1"}, b""),
        (200, {"ETag": '"x"'}, b"not json"),
        (200, {"ETag": '"y"'}, b'{"schemaVersion":9}'),
    ):
        rules.fail = failure
        backend.refresh()
        assert backend.is_enabled("opening_csv") is True
        assert backend.revision() == SHA


def test_rules_for_another_environment_are_ignored(serve: Serve) -> None:
    other = rules_doc()
    other["environment"] = "prod"
    backend, _ = server_backend(serve, Rules(other, SWS), autostart=False)
    backend.refresh()
    assert backend.revision() is None


def test_a_wrong_token_leaves_the_defaults(serve: Serve) -> None:
    fake = serve(Rules(rules_doc(), SWS).respond)
    backend = Backend(
        project="stock",
        environment="dev",
        defaults=DEFAULTS,
        source=from_server(fake.url, "sws_" + "b" * 43),
        autostart=False,
    )
    backend.refresh()
    assert backend.revision() is None
    assert backend.is_enabled("new_scanner") is True


def test_initial_rules_start_it_and_an_invalid_one_is_ignored(serve: Serve) -> None:
    rules = Rules(rules_doc(), SWS)
    backend, _ = server_backend(
        serve,
        rules,
        autostart=False,
        initial=rules_doc(opening_csv={"enabled": True, "rollout": 100}),
    )
    assert backend.revision() == SHA
    assert backend.is_enabled("opening_csv") is True
    bad, _ = server_backend(serve, rules, autostart=False, initial={"nope": 1})
    assert bad.revision() is None
    text, _ = server_backend(serve, rules, autostart=False, initial='{"schemaVersion":1')
    assert text.revision() is None


def test_the_background_thread_polls_and_stops(serve: Serve, fast: None) -> None:
    rules = Rules(rules_doc(opening_csv={"enabled": False, "rollout": 100}), SWS)
    backend, fake = server_backend(serve, rules, poll_seconds=0.01)
    assert backend.wait_ready(5)
    rules.set(rules_doc(SHA2, opening_csv={"enabled": True, "rollout": 100}))
    wait_for(lambda: backend.revision() == SHA2)
    backend.close()
    time.sleep(0.2)
    count = len(fake.requests)
    time.sleep(0.2)
    assert len(fake.requests) == count


def test_a_faulty_subscriber_does_not_break_others(serve: Serve) -> None:
    backend, _ = server_backend(serve, Rules(rules_doc(), SWS), autostart=False)
    calls: list[int] = []

    def boom() -> None:
        raise RuntimeError("boom")

    backend.subscribe(boom)
    backend.subscribe(lambda: calls.append(1))
    backend.refresh()
    assert calls == [1]


def test_github_source_reads_the_raw_file_on_the_branch(serve: Serve) -> None:
    rules = Rules(rules_doc(opening_csv={"enabled": True, "rollout": 100}), "ghp_secret")

    def respond(request: Any) -> Any:
        assert (
            request.path == "/repos/plu-nz/ops.switch/contents/stock/dev.json?ref=switch-snapshot"
        )
        assert request.headers["accept"] == "application/vnd.github.raw+json"
        return rules.respond(request)

    fake = serve(respond)
    tokens = iter(["ghp_secret", "ghp_secret"])
    backend = Backend(
        project="stock",
        environment="dev",
        defaults=DEFAULTS,
        source=from_github("plu-nz/ops.switch", token=lambda: next(tokens), api_url=fake.url),
        autostart=False,
    )
    backend.refresh()
    backend.refresh()
    assert backend.is_enabled("opening_csv") is True
    assert len(fake.requests) == 2
    assert fake.requests[1].headers["if-none-match"]


def test_constructor_validation() -> None:
    source = from_server("http://localhost", SWS)
    with pytest.raises(ValueError, match="project"):
        Backend(project="Stock", environment="dev", defaults={}, source=source, autostart=False)
    with pytest.raises(ValueError, match="environment"):
        Backend(project="stock", environment="", defaults={}, source=source, autostart=False)
    with pytest.raises(TypeError):
        Backend(
            project="stock",
            environment="dev",
            defaults={"a": None},  # type: ignore[dict-item]
            source=source,
            autostart=False,
        )
    with pytest.raises(ValueError, match="sws_"):
        from_server("http://localhost", "swt_" + "a" * 43)
    with pytest.raises(ValueError, match="http"):
        from_server("file:///etc/passwd", SWS)
    with pytest.raises(ValueError, match="exactly one"):
        from_github("plu-nz/ops.switch")
    with pytest.raises(ValueError, match="owner/name"):
        from_github("nope", token="t")
    with pytest.raises(ValueError, match="branch"):
        from_github("a/b", token="t", branch="x y")


def test_poll_interval_is_raised_to_the_minimum() -> None:
    backend = Backend(
        project="stock",
        environment="dev",
        defaults={},
        source=from_server("http://localhost", SWS),
        poll_seconds=1,
        autostart=False,
    )
    assert backend._poller._interval == 15.0
