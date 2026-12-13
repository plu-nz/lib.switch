# src/compiler

YAML-to-snapshot compiler and the `switch` CLI. The only place that may use Node APIs. Rules: [../../docs/contract.md](../../docs/contract.md#yaml-flags-file).

- [validate.ts](validate.ts): parses YAML (duplicate keys are errors), validates against [the schema](../../schema/flags.schema.json) with Ajv 2020, and cross-checks environments per flag.
- [compile.ts](compile.ts): filename and uniqueness checks, deterministic snapshot, revision precedence (`--revision`, `GITHUB_SHA`, `git rev-parse HEAD`, `local`).
- [token.ts](token.ts): token generation (`swt_` + 32 random bytes, base64url), hash, secret name.
- [set.ts](set.ts): edits `enabled` and `rollout` by source range, so comments and formatting stay byte-identical, then re-validates.
- [instance.ts](instance.ts): builds and serializes `.switch/instance.json` from the config; `compile` writes it next to `--out`.
- [config.ts](config.ts): parses and validates `switch.config.yaml` against [the config schema](../../schema/config.schema.json).
- [templates.ts](templates.ts): the files `switch init` writes (config, flags, Worker entry, wrangler, package, caller workflows, README, AGENTS), bundled into the CLI.
- [toggle.ts](toggle.ts): compares or writes the generated `toggle.yml` of the instance at a root (`switch workflows toggle`, the warning in `switch check`).
- [init.ts](init.ts): answer defaults and validation, package version, refuse-to-overwrite writes.
- [github-app.ts](github-app.ts): `switch github-app`: the prefilled GitHub App registration URL and next steps (parameter names cited in the file).
- [provision.ts](provision.ts): Cloudflare API calls for `switch provision` (zone check, secrets, rotate); the fetch is injected.
- [run.ts](run.ts): CLI commands `check`, `compile`, `token`, `set`, `config get`, `init`, `provision`, `github-app` (injectable I/O for tests).
- [cli.ts](cli.ts): bin entry point, bundled to `dist/compiler/cli.js`.

Syntax (also in [the contract](../../docs/contract.md#cli)):

```
switch check <dir> [--config <file>]
switch compile <dir> --out <file> [--revision <sha>] [--config <file>]
switch token <project> <env>
switch config get <key> [--config <file>]
switch workflows toggle [<root>] [--write | --check]
switch init <dir> [--repository ...] [--address ...] [--worker-name ...] [--project ...] [--environments ...] [--owner ...]
switch provision [<dir>] [--account-id <id>] [--rotate <project/env>] [--github | --no-github] [--panel [--client-id <id>] [--rotate-panel]]
switch github-app (--org <org> | --user) [--address <https-origin>] [--name <name>] [--config <file>]
switch set <dir> --project <p> --env <e> --flag <f> [--enabled true|false] [--rollout <0-100>]
```

Exit codes: 0 ok, 1 validation error, 2 usage error.

Parent: [../README.md](../README.md)
