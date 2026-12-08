# Changelog

All notable changes are recorded here. Versions follow the policy in [docs/contract.md](docs/contract.md#packaging-and-versioning): in 0.x, a minor bump may be breaking.

## Unreleased

## 0.1.0 - 2026-12-07

### Added

- Shared contract: names, YAML format, JSON Schema, snapshot format, HTTP API, token scheme, SDK interface, and rollout/ETag helpers with test vectors. Each flag state is `{ enabled, rollout }`.
- SDK `createSwitchClient` with mandatory local defaults, caching, polling, and subscriptions:
  - The cache is stored per url and token (`plunz_switch_cache:<fingerprint>`) and keeps every boolean flag the server returns, so a flag added to `defaults` later resolves after a 304.
  - A 401 reverts to defaults, drops that cache entry, and retries at the maximum backoff (about 5 minutes, with jitter).
  - The rollout key (`string`, or a synchronous or asynchronous function) is resolved before every request; an error, a 5 second timeout, or an invalid value sends no key for that request.
  - Backoff has plus or minus 20% jitter; requests omit credentials and the referrer; bodies of non-200 responses are cancelled; `get` ignores inherited property names.
- Compiler and `switch` CLI: `check`, `compile`, `token`, `set --enabled/--rollout` (comment-preserving edits).
  - YAML anchors, aliases, and `*.yml` files are rejected.
  - Invalid `--revision`, `--project`, `--env`, or `--flag` values are usage errors (exit 2).
- Worker factory `createSwitchWorker` implementing the HTTP API and token scheme:
  - `parseSnapshot` validates the snapshot at runtime, including `revision` (40-hex commit or `local`).
  - Secrets are trimmed and lowercased and count as missing unless they are 64 hex characters; a token hash that matches more than one pair gets 401.
- CI runs the checks and the tests (`pnpm verify`); the built CLI is committed as an executable file.
