# plunz-switch (Python)

Python SDK for [Switch](../README.md), the PLUNZ feature-flag engine. Import it as `plunz_switch`. Python 3.11 or later, standard library only at runtime. Typed (`py.typed`).

Parent: [../README.md](../README.md). Contract: [../docs/contract.md](../docs/contract.md). Source: [src/plunz_switch/](src/plunz_switch/README.md). Tests: [tests/](tests/README.md).

## Install

Releases are GitHub Releases of `plu-nz/lib.switch`; there is no PyPI package. Each release attaches the wheel and the sdist (with `.sha256` files and attestations) and refreshes the package index at `https://plu-nz.github.io/lib.switch/simple/plunz-switch/`. The optional extra `github-app` adds `cryptography` for App authentication. Declare the index as explicit and pin the package to it:

```toml
# pyproject.toml (uv)
[project]
dependencies = ["plunz-switch[github-app]==0.8.0"]

[[tool.uv.index]]
name = "plunz-switch"
url = "https://plu-nz.github.io/lib.switch/simple/"
explicit = true

[tool.uv.sources]
plunz-switch = { index = "plunz-switch" }
```

```toml
# pyproject.toml (Poetry)
[[tool.poetry.source]]
name = "plunz-switch"
url = "https://plu-nz.github.io/lib.switch/simple/"
priority = "explicit"

[tool.poetry.dependencies]
plunz-switch = { version = "0.8.0", source = "plunz-switch", extras = ["github-app"] }
```

```text
# requirements.txt (pip); the hash is the content of the release's .sha256 file
plunz-switch[github-app] @ https://github.com/plu-nz/lib.switch/releases/download/v0.8.0/plunz_switch-0.8.0-py3-none-any.whl \
    --hash=sha256:<sha256 of the wheel>
```

Install the last one with `pip install --require-hashes -r requirements.txt`; `--require-hashes` also needs a hash for every dependency, which `uv pip compile --generate-hashes` or `pip-compile --generate-hashes` writes.

The index is explicit on purpose: never use `--extra-index-url`, because a package of the same name on another index would win. Verify a download with `gh attestation verify <file> -R plu-nz/lib.switch`. A plain `--index-url` of this index cannot resolve the `github-app` extra, because `cryptography` is not on it ("cryptography was not found in the package registry"); the explicit-index setup above keeps PyPI as the default index for every other package.

From a checkout: `pip install "./python[github-app]"`.

## Backend: evaluate locally

A backend downloads the rules of one project and environment and evaluates every flag in your process, with no network call per request. `is_enabled` is synchronous, local and never raises.

```python
from plunz_switch import Backend, from_github

backend = Backend(
    project="stock",
    environment="prod",
    defaults={
        "opening_csv": False,
        "new_scanner": False,
    },  # used until rules arrive, and for unknown flags
    source=from_github("my-org/my-instance", token=read_only_token),  # the snapshot branch
)
backend.wait_ready(5)  # optional: wait for the first poll
backend.is_enabled("opening_csv", key=user_hash)
backend.close()  # or: with Backend(...) as backend:
```

### Sources

- `from_github(repository, *, branch="switch-snapshot", token=None, app=None)`: reads `<project>/<env>.json` from the snapshot branch with the contents API (raw). `token` is a string or a function called on every request (a fine-grained token with read-only Contents on the instance repository). Or `app=GitHubApp(app_id, private_key, installation_id=None)`, the read-only backend App; it needs the `github-app` extra. The installation is found with `GET /repos/{repository}/installation` and its token is cached until 5 minutes before it expires, scoped to Contents read on that one repository.
- `from_server(url, token)`: `GET <url>/v1/rules` with a server token (`sws_`).

### Behaviour

- Evaluation order: a disabled flag is false, a key in `deny` is false, a key in `allow` is true, then the rollout. Without a key the lists do not apply. A key that is not 1 to 128 printable ASCII characters counts as no key.
- Polling is conditional (ETag and 304) every `poll_seconds` (default 60, minimum 15). Failures back off exponentially up to 5 minutes with jitter; `Retry-After`, `X-RateLimit-Reset` (when the limit is spent) and `X-Poll-Interval` are honoured.
- Fail-safe: the last good rules are kept on any failure. Without rules, and for a flag the rules do not hold, `defaults` answer (`False` for a flag with no default). A document that fails validation, or is for another project or environment, is ignored.
- `initial=` starts from a rules document (dict, text or bytes), for example a bundled file; an invalid one is ignored.
- `revision()` is the revision of the rules in use. `subscribe(fn)` returns an unsubscribe function; `fn` runs on the polling thread when the rules change.
- `refresh()` polls now. `close()` stops polling. `autostart=False` delays the thread until `start()`.

### asyncio

`AsyncBackend` has the same options. A task polls and each request runs in `asyncio.to_thread` over `urllib`; `is_enabled` stays synchronous.

```python
async with AsyncBackend(project="stock", environment="prod", defaults={...}, source=...) as backend:
    await backend.ready()
    backend.is_enabled("opening_csv", key=user_hash)
```

## Client: the server evaluates

`Client` and `AsyncClient` call `GET /v1/flags` with a client token (`swt_`) and return booleans. The rollout key belongs to the client (`key="..."` or a function), because the server evaluates it; `is_enabled(flag)` takes no key. Options and failure handling are as above.

```python
from plunz_switch import Client

client = Client(
    url="https://switch.example.com",
    token=swt_token,
    defaults={"opening_csv": False},
    key=user_hash,
)
client.is_enabled("opening_csv")
```

Never put a server token (`sws_`) or a read token in a browser or a mobile app. Use a client token there.

## String, number and JSON flags (0.9)

`get(flag)` on `Client`, `AsyncClient`, `Backend` and `AsyncBackend` returns the value of a multivariate flag (str, int/float, or a JSON value). It returns the default when the flag is unknown, the rules are missing, or the kind of the default (str, number, JSON, bool) does not match the value. `backend.get("plan", key=user_hash)` takes a key; `client.get("plan")` does not. `is_enabled` keeps answering booleans only.

## Evaluation helpers

`plunz_switch.bucket(flag, key)`, `is_enabled(flag, state, key=None)` and `evaluate(flags, key=None)` are the shared rollout evaluation; the tests run `../test/vectors.json` through them directly. `parse_rules` and `parse_rules_text` validate a rules document.

## Development

```bash
cd python
uv venv --python 3.11 && uv pip install -r requirements-dev.txt   # or: python -m venv .venv
.venv/bin/ruff check . && .venv/bin/ruff format --check .
.venv/bin/mypy              # strict
.venv/bin/pytest
.venv/bin/python -m build   # wheel and sdist, hatchling
```

The version in `pyproject.toml` must equal `package.json`, with a prerelease written the Python way (`0.6.0-rc.1` is `0.4.2rc1`). CI checks it.
