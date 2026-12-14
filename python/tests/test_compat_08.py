"""A 0.8 client and a 0.8 backend (the unchanged 0.8.0 sources) against a 0.9 instance.

The 0.9 side is the shared vector instance: a boolean flag and three multivariate flags. The apps on
0.8 keep serving their booleans and the defaults of the multivariate flags.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from collections.abc import Callable
from pathlib import Path
from types import ModuleType

from conftest import SHA, VECTORS, FakeServer, Handler, Request, Rules, etag_of

SWS = "sws_" + "a" * 43
SWT = "swt_" + "a" * 43
Serve = Callable[[Handler], FakeServer]
INSTANCE = VECTORS["multivariateInstance"]


def load_v08() -> ModuleType:
    package = Path(__file__).parent / "fixtures_v08" / "plunz_switch_v08"
    existing = sys.modules.get("plunz_switch_v08")
    if existing is not None:
        return existing
    spec = importlib.util.spec_from_file_location(
        "plunz_switch_v08", package / "__init__.py", submodule_search_locations=[str(package)]
    )
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["plunz_switch_v08"] = module
    spec.loader.exec_module(module)
    return module


def test_the_08_backend_reads_a_document_with_the_multivariate_member(serve: Serve) -> None:
    v08 = load_v08()
    fake = serve(Rules(json.loads(INSTANCE["rules"]["text"]), SWS).respond)
    backend = v08.Backend(
        project="stock",
        environment="dev",
        defaults={"new_scanner": False, "checkout_layout": False, "batch_size": True},
        source=v08.from_server(fake.url, SWS),
        poll_seconds=3600,
    )
    with backend:
        assert backend.wait_ready(5)
        assert backend.revision() == SHA
        assert backend.is_enabled("new_scanner") is True
        assert backend.is_enabled("checkout_layout", "a") is False  # the default
        assert backend.is_enabled("batch_size", "a") is True  # the default
        assert backend.is_enabled("layout_config") is False


def test_the_08_client_ignores_non_boolean_values(serve: Serve) -> None:
    v08 = load_v08()
    flags = {
        "new_scanner": True,
        "checkout_layout": "v2",
        "batch_size": 2.5,
        "layout_config": {"a": True, "b": [1, 2]},
    }

    def respond(request: Request) -> tuple[int, dict[str, str], bytes]:
        body = json.dumps({"flags": flags, "revision": SHA}, separators=(",", ":")).encode()
        return 200, {"ETag": etag_of(body)}, body

    fake = serve(respond)
    client = v08.Client(
        url=fake.url,
        token=SWT,
        defaults={"new_scanner": False, "checkout_layout": False, "batch_size": True},
        key="a",
        autostart=False,
    )
    client.refresh()
    assert client.is_enabled("new_scanner") is True
    assert client.is_enabled("checkout_layout") is False
    assert client.is_enabled("batch_size") is True
    assert client.is_enabled("layout_config") is False
    assert client.revision() == SHA
