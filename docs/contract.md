# Switch contract

Version 0.1. Code mirror: [../src/contract.ts](../src/contract.ts) and [../src/rollout.ts](../src/rollout.ts). Test vectors: [../test/vectors.json](../test/vectors.json).

## Names

| Thing | Rule |
| --- | --- |
| project | `^[a-z][a-z0-9]{0,30}$` |
| environment | same as project; `description` is reserved |
| flag | `^[a-z][a-z0-9_]{0,62}$` |
| rollout key | 1 to 128 characters from `[\x21-\x7E]` |
| token | `^swt_[A-Za-z0-9_-]{43}$` (32 random bytes, base64url) |

## YAML flags file

One file per project at `flags/<project>.yaml`. The filename (without extension) must equal `project`.

```yaml
project: stock
environments: [dev, prod]
flags:
  opening_csv:
    description: Show the opening-stock CSV import to managers.
    dev:  { on: true,  rollout: 100 }
    prod: { on: false }   # rollout defaults to 100
```

The structure is validated by [../schema/flags.schema.json](../schema/flags.schema.json) (JSON Schema draft 2020-12, `$id` `https://github.com/plu-nz/lib.switch/schema/flags.schema.json`): an object with no extra properties and required `project`, `environments` (non-empty, unique), and `flags` (at most 200, names match the flag pattern). Each flag requires `description` (string, 1 to 300 characters) and holds one state per environment. A state has a required boolean `on` and an integer `rollout` from 0 to 100 (default 100), and no other keys.

Because a flag object holds both `description` and environment states, `description` cannot be an environment name. The schema enforces this with `not: {const: "description"}` on `environments` items and a negative lookahead in the flag-level environment pattern.

### Compiler cross-checks (implemented in the compiler front)

- The filename equals `project`.
- Projects are unique across files.
- Every flag defines exactly the environments listed in `environments`, no more and no fewer.
- No duplicate YAML keys.
- A missing `rollout` becomes 100.

## Snapshot

`.switch/snapshot.json` is deterministic: keys sorted, descriptions dropped, compact JSON.

```json
{"schemaVersion":1,"revision":"<40-hex commit>","projects":{"stock":{"environments":{"dev":{"opening_csv":{"on":true,"rollout":100}},"prod":{"opening_csv":{"on":false,"rollout":100}}}}}}
```

`revision` precedence: `--revision` flag, then `GITHUB_SHA`, then `git rev-parse HEAD`, then `"local"`. `createSwitchWorker` accepts `unknown`, validates the snapshot shape at runtime (`schemaVersion` 1, names, states), and throws on invalid input, so a JSON import needs no cast.

## HTTP API

Origin `https://switch.plu.nz`.

### GET /v1/flags

Request headers: `Authorization: Bearer <token>` (required), `X-Switch-Key` (optional rollout key), `If-None-Match` (optional).

**200** body `{"flags":{...},"revision":"<sha>"}`: flag names sorted, values booleans, no whitespace. It never contains the project, the environment, or rules.

**304** has no body and carries the same headers as the 200.

Headers on 200 and 304:

- `ETag`
- `Cache-Control: private, no-cache`
- `Vary: Authorization, X-Switch-Key`
- `Content-Type: application/json; charset=utf-8`
- `X-Content-Type-Options: nosniff`

**Evaluation.** A flag is true iff `on` and (`rollout === 100` or (a key is present and `bucket(flag, key) < rollout`)). Without a key only 100% flags can be true.

**Bucket.** The first 4 bytes of SHA-256(UTF-8(`flag + ":" + key`)) read as a big-endian uint32, modulo 100. Project and environment are not part of the hash.

**ETag.** `W/"` + the first 32 hex characters of SHA-256 over the exact body bytes + `"`. `If-None-Match` is split on commas, each value trimmed and stripped of `W/`, then compared; `*` matches.

### Errors

JSON `{"error":"<code>"}` with `Cache-Control: no-store`.

| Status | Code | Extra header |
| --- | --- | --- |
| 400 | `invalid_key` | |
| 401 | `unauthorized` | `WWW-Authenticate: Bearer realm="switch"` |
| 404 | `not_found` | |
| 405 | `method_not_allowed` | `Allow` |
| 500 | `internal` | |

### CORS

On every `/v1` response, errors included: `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: authorization, x-switch-key, if-none-match`, `Access-Control-Expose-Headers: etag`. `OPTIONS` returns 204 with `Access-Control-Max-Age: 7200`.

### GET /healthz

No token. Returns `{"ok":true,"revision":"<sha>"}` with `Cache-Control: no-store`.

### Logging

The Worker never calls `console.*` and never logs headers. Consumers set `observability.enabled: false` and `workers_dev: false` in their wrangler configuration.

## Tokens

`switch token <project> <env>` prints the token, its hash, and the secret name. It writes nothing.

- Hash: lowercase hex SHA-256 of the whole token string.
- One Worker secret per token, named `SWITCH_TOKEN_<PROJECT>_<ENV>` in uppercase. Its value is the hash.
- Lookup: validate the token format, hash it, and compare in constant time against every project and environment pair in the snapshot. A pair without a secret is unreachable.

## CLI

The package bin `switch` (`dist/compiler/cli.js`, Node 24). Syntax is fixed:

```
switch check <dir>
switch compile <dir> --out <file> [--revision <sha>]
switch token <project> <env>
switch set <dir> --project <p> --env <e> --flag <f> [--on true|false] [--rollout <0-100>]
```

- `<dir>` holds the `<project>.yaml` flags files (non-`.yaml` files are ignored).
- `check` validates every file and the cross-checks, and writes nothing.
- `compile` writes the snapshot (plus a trailing newline) to `<file>`, creating parent directories. `--revision` takes a 40-hex commit or `local`.
- `token` prints the token, its hash and the secret name; it writes nothing.
- `set` changes `on` and/or `rollout` of one flag in `<dir>/<project>.yaml`, keeping comments and formatting, and re-validates. At least one of `--on` and `--rollout` is required.
- Exit codes: 0 ok, 1 validation or runtime error (invalid flags files, unknown flag or environment, nothing to set, value out of range), 2 usage error (unknown command or option, missing or malformed argument).

## Client SDK

Types: [../src/contract.ts](../src/contract.ts) (`SwitchClientOptions`, `SwitchClient`).

```ts
createSwitchClient<D extends Record<string, boolean>>(opts: {
  url?: string;               // default "https://switch.plu.nz"
  token?: string;             // absent: defaults only, never calls fetch
  defaults: D;
  key?: string | (() => Promise<string>); // default: random UUID stored at "plunz_switch_key"
  storage?: Pick<Storage, "getItem" | "setItem"> | null; // default localStorage else memory
  pollMs?: number;            // default 30_000
  fetch?: typeof fetch;
}): { get<K extends keyof D>(k: K): boolean; subscribe(fn: () => void): () => void;
      ready: Promise<void>; refresh(): Promise<void>; close(): void }
```

Behaviour:

- The cache lives at storage key `plunz_switch_cache` as `{etag, flags, revision}`.
- Unknown flags and non-boolean values from the server are ignored; `get` falls back to `defaults`.
- The SDK sends `If-None-Match` with the cached ETag.
- It polls only while the page is visible, and refreshes on `visibilitychange` to visible and on `focus`, debounced to 5 seconds.
- On errors it backs off exponentially up to 5 minutes.
- A 401 stops polling and the SDK keeps using defaults.
- It sends only three headers: `Authorization`, `X-Switch-Key`, `If-None-Match`. No telemetry.
- An OpenFeature adapter is not part of the MVP.

## Packaging and versioning

- One package, `@plunz/switch`, with subpath exports `./client`, `./worker`, `./schema/flags.schema.json`, and the bin `switch`.
- Zero runtime dependencies. `hono`, `yaml`, `ajv`, and `esbuild` are exact-pinned devDependencies bundled into the committed `dist/`. There is no install or prepare script. CI fails if `dist/` is stale.
- Consumers install by tag: `github:plu-nz/lib.switch#vX.Y.Z`.
- Releases are annotated tags `vX.Y.Z` on `main` that match `package.json`. Tags are never moved.
- In 0.x a minor bump may be breaking. Changes are recorded in [../CHANGELOG.md](../CHANGELOG.md).
- The API (`/v1`) and `schemaVersion` are versioned independently of the package.
