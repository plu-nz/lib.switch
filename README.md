# lib.switch

Switch is the PLUNZ feature-flag engine: GitOps flags, evaluated on a Cloudflare Worker, read by a small SDK. This repository is the reusable engine only; it holds no flags and deploys nothing.

Status: contract and scaffold. The SDK, Worker, and compiler are stubs.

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
