# lib.switch

Switch is the PLUNZ feature-flag engine: GitOps flags, evaluated on a Cloudflare Worker, read by a small SDK. This repository is the reusable engine only; it holds no flags and deploys nothing.

Status: 0.8.0, the kit, the panel and the backends (key lists, the TypeScript and Python SDKs, the Node server and image), see [docs/plan-0.4.md](docs/plan-0.4.md), [docs/plan-0.3.md](docs/plan-0.3.md) and [docs/plan-0.2.md](docs/plan-0.2.md).

## Usage

- **CLI** (`switch`): validate and compile a flags directory, mint tokens, edit flags.

  ```bash
  switch check <dir> [--config <file>]
  switch compile <dir> --out <file> [--revision <sha>]
  switch config get <key>
  switch init <dir> --repository <owner/name> --address <https-origin> --owner <@user|@org/team>
  switch provision [<dir>] [--panel]
  switch github-app (--org <org> | --user) [--address <https-origin>]
  switch token <project> <env>
  switch set <dir> --project <p> --env <e> --flag <f> [--enabled true|false] [--rollout N | --serve <variant> | --split a:50,b:50]
  ```

- **Server** (`@plunz/switch/server`): `createSwitchApp(snapshot, { secret })` returns a runtime-neutral Hono app serving the HTTP API with token auth and ETag. `parseSnapshot` is exported too.
- **Instance kit**: `switch init <dir>` scaffolds an instance, `switch provision` creates its Worker secrets, and `.github/workflows/instance-*.yml` are reusable workflows (check, deploy, toggle, cleanup). See [docs/adopting.md](docs/adopting.md).
- **Panel**: the Worker also serves a web app at `/` where signed-in users (GitHub App, their own token) change flags, open pull requests for protected environments, and follow the deploy. Enabled by passing `.switch/instance.json` to `createSwitchWorker`; `switch github-app` and `switch provision --panel` set it up. See [docs/adopting.md](docs/adopting.md#the-panel).
- **Cloudflare Worker** (`@plunz/switch/cloudflare`): `createSwitchWorker(snapshot)` wires the server to the Worker `env`. `@plunz/switch/worker` is a deprecated alias.
- **Backend SDK** (`@plunz/switch/backend`): `createSwitchBackend({ project, environment, defaults, source })` with `fromGitHub` (snapshot branch, token or read-only App) or `fromServer` (`/v1/rules`) answers `isEnabled` synchronously, polls with conditional requests, and falls back to the last good rules, then the defaults.
- **Node server** (`@plunz/switch/node`): `createSwitchNodeServer({ source })` serves the same API on Node from a snapshot file or the GitHub snapshot branch, polls it with ETag and keeps the last good snapshot when a fetch fails. `switch serve` runs it, and the image `ghcr.io/plu-nz/switch` packages it. See [docs/adopting.md](docs/adopting.md#run-your-own-server-runtime-node).
- **Python SDK** ([python/](python/README.md), `plunz-switch`): `Backend`, `AsyncBackend`, `Client` and `AsyncClient`, standard library only; the same sources as the backend SDK.
- **SDK** (`@plunz/switch/client`): `createSwitchClient({ url, defaults, token, ... })` (`url` is required) returns a client with `get`, `subscribe`, `ready`, `refresh`, and `close`. Local defaults are mandatory and used when offline or without a token.
- **Schemas**: `@plunz/switch/schema/flags.schema.json` and `@plunz/switch/schema/config.schema.json` (for `switch.config.yaml`).

## Install

Releases are GitHub Releases with the tarball `plunz-switch-X.Y.Z.tgz`, a SHA-256 file, and a build provenance attestation; there is no npm publishing.

```bash
gh attestation verify plunz-switch-X.Y.Z.tgz -R plu-nz/lib.switch
pnpm add -D https://github.com/plu-nz/lib.switch/releases/download/vX.Y.Z/plunz-switch-X.Y.Z.tgz
```

See [docs/adopting.md](docs/adopting.md) for the whole path from `switch init` to a running instance.

## Contents

- [docs/](docs/README.md): the [contract](docs/contract.md).
- [schema/](schema/README.md): JSON Schemas for flags files and `switch.config.yaml`.
- [src/](src/README.md): contract types, rollout helpers, SDK, server, runtime adapters, compiler.
- [python/](python/README.md): the Python SDK.
- [test/](test/README.md): tests and shared vectors.
- [scripts/](scripts/README.md): build tooling.
- [dist/](dist/README.md): committed build output.
- [.github/](.github/README.md): CI.
- [AGENTS.md](AGENTS.md): agent and contributor instructions, commands, dependency policy.
- [CHANGELOG.md](CHANGELOG.md)
- [LICENSE](LICENSE): MIT.

## Development

Node 24 and pnpm 12.16.1.

```bash
pnpm install --frozen-lockfile
pnpm verify && pnpm build
```
