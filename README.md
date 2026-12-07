# lib.switch

Switch is the PLUNZ feature-flag engine: GitOps flags, evaluated on a Cloudflare Worker, read by a small SDK. This repository is the reusable engine only; it holds no flags and deploys nothing.

Status: 0.1.0. The compiler, `switch` CLI, Worker factory, and SDK are implemented.

## Usage

- **CLI** (`switch`): validate and compile a flags directory, mint tokens, edit flags.

  ```bash
  switch check <dir>
  switch compile <dir> --out <file> [--revision <sha>]
  switch token <project> <env>
  switch set <dir> --project <p> --env <e> --flag <f> [--on true|false] [--rollout N]
  ```

- **Worker factory** (`@plunz/switch/worker`): `createSwitchWorker(snapshot)` validates a compiled snapshot and returns a Hono-based Worker (`fetch` handler) serving the HTTP API with token auth and ETag. `parseSnapshot` is exported too.
- **SDK** (`@plunz/switch/client`): `createSwitchClient({ defaults, token, ... })` returns a client with `get`, `subscribe`, `ready`, `refresh`, and `close`. Local defaults are mandatory and used when offline or without a token.
- **Schema**: `@plunz/switch/schema/flags.schema.json`.

## Install

Consumers pin a Git tag; there is no npm publishing.

```bash
pnpm add -D github:plu-nz/lib.switch#vX.Y.Z
```

## Contents

- [docs/](docs/README.md): the [contract](docs/contract.md).
- [schema/](schema/README.md): JSON Schema for flags files.
- [src/](src/README.md): contract types, rollout helpers, SDK, Worker factory, compiler.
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
pnpm check && pnpm test && pnpm build
```
