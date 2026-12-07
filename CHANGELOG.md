# Changelog

All notable changes are recorded here. Versions follow the policy in [docs/contract.md](docs/contract.md#packaging-and-versioning): in 0.x, a minor bump may be breaking.

## Unreleased

### Changed

- The state field `on` is renamed `enabled` in YAML, the snapshot, the schema, and `switch set --enabled` (replaces `--on`). The 0.1.0 tag was never published, so this is not a breaking release.
- Client: `key` may be a synchronous or asynchronous function, resolved before every request; an error or an invalid value sends no key for that request.
- Client: a 401 reverts to defaults and drops the cache, then retries at the maximum backoff (about 5 minutes, with jitter) instead of stopping.
- Client: backoff has plus or minus 20% jitter; requests omit credentials and the referrer; bodies of non-200 responses are cancelled.
- Worker: `parseSnapshot` requires `revision` to be a 40-hex commit or `local`.
- Worker: a secret is trimmed and lowercased, and counts as missing unless it is 64 hex characters; a token hash that matches more than one pair gets 401.
- CLI: an invalid `--revision`, `--project`, `--env` or `--flag` is a usage error (exit 2); `*.yml` files in the flags directory are an error.
- Compiler: YAML anchors and aliases are rejected.
- CI runs the tests (`pnpm verify`) as well as the checks.

### Fixed

- Client: the cache keeps every boolean flag the server returned, so a flag added to `defaults` later is resolved after a 304.
- Client: the cache is keyed by a fingerprint of url and token, so projects and environments on one origin do not share it.
- Client: `get` ignores inherited property names such as `constructor`.
- Client: an invalid rollout key is no longer sent (no 400 loop).
- Built CLI is committed as an executable file.

## 0.1.0 - 2026-12-07

### Added

- Shared contract: names, YAML format, JSON Schema, snapshot format, HTTP API, token scheme, SDK interface (types only), and rollout/ETag helpers with test vectors.
- SDK `createSwitchClient` with mandatory local defaults, caching, polling, and subscriptions.
- Compiler and `switch` CLI: `check`, `compile`, `token`, `set` (comment-preserving edits).
- Worker factory `createSwitchWorker` implementing the HTTP API and token scheme.
- Runtime snapshot validation (`parseSnapshot`) in the Worker factory.
