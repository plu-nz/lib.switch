# src/compiler

YAML-to-snapshot compiler and the `switch` CLI. The only place that may use Node APIs. Rules: [../../docs/contract.md](../../docs/contract.md#yaml-flags-file).

- [validate.ts](validate.ts): parses YAML (duplicate keys are errors), validates against [the schema](../../schema/flags.schema.json) with Ajv 2020, and cross-checks environments per flag.
- [compile.ts](compile.ts): filename and uniqueness checks, deterministic snapshot, revision precedence (`--revision`, `GITHUB_SHA`, `git rev-parse HEAD`, `local`).
- [token.ts](token.ts): token generation (`swt_` + 32 random bytes, base64url), hash, secret name.
- [set.ts](set.ts): edits `on` and `rollout` by source range, so comments and formatting stay byte-identical, then re-validates.
- [run.ts](run.ts): CLI commands `check`, `compile`, `token`, `set` (injectable I/O for tests).
- [cli.ts](cli.ts): bin entry point, bundled to `dist/compiler/cli.js`.

Exit codes: 0 ok, 1 invalid input or failed check, 2 usage error.

Parent: [../README.md](../README.md)
