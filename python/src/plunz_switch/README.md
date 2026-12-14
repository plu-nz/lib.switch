# plunz_switch

The package. Parent: [../../README.md](../../README.md).

- `__init__.py`: public API.
- `rollout.py`: `bucket`, `is_enabled`, `evaluate`; mirrors `src/rollout.ts`.
- `_values.py`: kind matching of default and value for `get`.
- `rules.py`: rules document validation; mirrors `src/rules.ts`.
- `backend.py`: `Backend`, `AsyncBackend`.
- `client.py`: `Client`, `AsyncClient` (`/v1/flags`).
- `sources.py`: `from_github`, `from_server`.
- `_app.py`: `GitHubApp`, the RS256 JWT and installation tokens (needs the `github-app` extra).
- `_poll.py`: conditional polling, backoff, thread and asyncio runners.
- `_http.py`: urllib transport without redirects.
