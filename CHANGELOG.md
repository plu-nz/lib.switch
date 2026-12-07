# Changelog

All notable changes are recorded here. Versions follow the policy in [docs/contract.md](docs/contract.md#packaging-and-versioning): in 0.x, a minor bump may be breaking.

## Unreleased

## 0.1.0 - 2026-12-07

### Added

- Shared contract: names, YAML format, JSON Schema, snapshot format, HTTP API, token scheme, SDK interface (types only), and rollout/ETag helpers with test vectors.
- SDK `createSwitchClient` with mandatory local defaults, caching, polling, and subscriptions.
- Compiler and `switch` CLI: `check`, `compile`, `token`, `set` (comment-preserving edits).
- Worker factory `createSwitchWorker` implementing the HTTP API and token scheme.
- Runtime snapshot validation (`parseSnapshot`) in the Worker factory.
