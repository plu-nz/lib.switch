# tests

pytest suites for the Python package. Parent: [../README.md](../README.md).

- `conftest.py`: an in-process HTTP server, fake rules source, shared helpers; loads `../../test/vectors.json`.
- `test_vectors.py`: the shared vectors, list cases included.
- `test_rules.py`: rules document validation.
- `test_multivariate.py`: multivariate rules, `get` in client and backend modes, sync and asyncio.
- `test_compat_08.py`: the unchanged 0.8.0 sources ([fixtures_v08/](fixtures_v08/README.md)) against a 0.9 instance.
- `test_poller.py`: ETag, backoff, rate limits, without a network.
- `test_backend.py`, `test_client.py`, `test_async.py`: sources, fail-safe behaviour, threaded and asyncio modes.
- `test_app.py`: GitHub App authentication against a fake GitHub that verifies the RS256 JWT.
