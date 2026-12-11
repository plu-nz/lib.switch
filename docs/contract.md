# Switch contract

Version 0.2 (unreleased). Code mirror: [../src/contract.ts](../src/contract.ts) and [../src/rollout.ts](../src/rollout.ts). Test vectors: [../test/vectors.json](../test/vectors.json).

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
    dev:  { enabled: true,  rollout: 100 }
    prod: { enabled: false }   # rollout defaults to 100
```

The structure is validated by [../schema/flags.schema.json](../schema/flags.schema.json) (JSON Schema draft 2020-12, `$id` `https://github.com/plu-nz/lib.switch/schema/flags.schema.json`): an object with no extra properties and required `project`, `environments` (non-empty, unique), and `flags` (at most 200, names match the flag pattern). Each flag requires `description` (string, 1 to 300 characters) and holds one state per environment. A state has a required boolean `enabled` and an integer `rollout` from 0 to 100 (default 100), and no other keys.

Because a flag object holds both `description` and environment states, `description` cannot be an environment name. The schema enforces this with `not: {const: "description"}` on `environments` items and a negative lookahead in the flag-level environment pattern.

### Compiler cross-checks (implemented in the compiler front)

- The filename equals `project`.
- Projects are unique across files.
- Every flag defines exactly the environments listed in `environments`, no more and no fewer.
- No duplicate YAML keys.
- No YAML anchors or aliases (including merge keys): every state is written out.
- Files named `*.yml` in the flags directory are an error (use `.yaml`); other non-`.yaml` files are ignored.
- A missing `rollout` becomes 100.

## Snapshot

`.switch/snapshot.json` is deterministic: keys sorted, descriptions dropped, compact JSON.

```json
{"schemaVersion":1,"revision":"<40-hex commit>","projects":{"stock":{"environments":{"dev":{"opening_csv":{"enabled":true,"rollout":100}},"prod":{"opening_csv":{"enabled":false,"rollout":100}}}}}}
```

`revision` is a 40-character lowercase hex commit or `"local"`. Precedence: `--revision` flag, then `GITHUB_SHA`, then `git rev-parse HEAD`, then `"local"`. `createSwitchApp` and `createSwitchWorker` accept `unknown`, validates the snapshot shape at runtime (`schemaVersion` 1, `revision`, names, states), and throws on invalid input, so a JSON import needs no cast.

## HTTP API

The origin is the address of the instance (`address` in `switch.config.yaml`); the package has no default origin. One origin serves the flag API and, from 0.3, the panel.

Reserved paths. `/`, `/panel/`, and `/v1/rules` answer `404 not_found` in 0.2 for every method, like any unknown path. `/` and `/panel/` are reserved for the panel (0.3); `/v1/rules` is reserved for the server SDK (0.4). Instances must not rely on them staying 404. The list is `RESERVED_PATHS` in [../src/contract.ts](../src/contract.ts), and the conformance suite checks it.

### Server and runtimes
- `createSwitchApp(snapshot, { secret })` (`@plunz/switch/server`) returns a Hono app implementing this whole API. It is runtime-neutral: it uses only the Fetch API and WebCrypto. `secret(name, c)` returns the token hash stored for `SWITCH_TOKEN_<PROJECT>_<ENV>`, or `undefined`; `c` is the Hono context of the request, for runtimes whose secrets are per request. `parseSnapshot` is exported from here too.
- `createSwitchWorker(snapshot)` (`@plunz/switch/cloudflare`) returns `{ fetch(request, env) }` and reads each secret from the Worker `env`. Its responses are the same as in 0.1.0. `@plunz/switch/worker` is a deprecated alias of `./cloudflare`, kept through 0.x.
- Every runtime adapter must pass the conformance suite ([../test/conformance.ts](../test/conformance.ts)).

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

**Evaluation.** A flag is true iff `enabled` and (`rollout === 100` or (a key is present and `bucket(flag, key) < rollout`)). Without a key only 100% flags can be true.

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

The server and the adapters never call `console.*` and never logs headers. Consumers set `observability.enabled: false` and `workers_dev: false` in their wrangler configuration.

## Tokens

`switch token <project> <env>` prints the token, its hash, and the secret name. It writes nothing.

- Hash: lowercase hex SHA-256 of the whole token string.
- One Worker secret per token, named `SWITCH_TOKEN_<PROJECT>_<ENV>` in uppercase. Its value is the hash.
- Lookup: validate the token format, hash it, and compare in constant time against every project and environment pair in the snapshot. A secret is trimmed and lowercased first; a value that is not exactly 64 lowercase hex characters then counts as missing. A pair without a (valid) secret is unreachable. If the hash matches more than one pair the request is answered 401.

## CLI

The package bin `switch` (`dist/compiler/cli.js`, Node 24). Syntax is fixed:

```
switch check <dir>
switch compile <dir> --out <file> [--revision <sha>]
switch token <project> <env>
switch set <dir> --project <p> --env <e> --flag <f> [--enabled true|false] [--rollout <0-100>]
```

- `<dir>` holds the `<project>.yaml` flags files (non-`.yaml` files are ignored, except `*.yml`, which is an error).
- `check` validates every file and the cross-checks, and writes nothing. It also validates the instance configuration: `--config <file>` names it (a missing file is an error); without the option it checks `switch.config.yaml` in the parent directory of `<dir>` (so `flags/` next to `switch.config.yaml`) when that file exists, and skips it otherwise. Problems from the config are prefixed `switch.config.yaml:`.
- `compile` writes the snapshot (plus a trailing newline) to `<file>`, creating parent directories. `--revision` takes a 40-hex commit or `local`; anything else is a usage error.
- `token` prints the token, its hash and the secret name; it writes nothing.
- `set` changes `enabled` and/or `rollout` of one flag in `<dir>/<project>.yaml`, keeping comments and formatting, and re-validates. At least one of `--enabled` and `--rollout` is required. `--project`, `--env` and `--flag` must match the name rules above (and `--env` may not be `description`) before any path is built; otherwise it is a usage error.
- Exit codes: 0 ok, 1 validation or runtime error (invalid flags files, unknown flag or environment, nothing to set, value out of range), 2 usage error (unknown command or option, missing or malformed argument, invalid name or `--revision`).

## Client SDK

Types: [../src/contract.ts](../src/contract.ts) (`SwitchClientOptions`, `SwitchClient`).

```ts
createSwitchClient<D extends Record<string, boolean>>(opts: {
  url: string;                // required: origin of your Switch instance; no default
  token?: string;             // absent: defaults only, never calls fetch
  defaults: D;
  key?: string | (() => string | Promise<string>); // default: random UUID stored at "plunz_switch_key"
  storage?: Pick<Storage, "getItem" | "setItem"> | null; // default localStorage else memory
  pollMs?: number;            // default 30_000
  fetch?: typeof fetch;
}): { get<K extends keyof D>(k: K): boolean; subscribe(fn: () => void): () => void;
      ready: Promise<void>; refresh(): Promise<void>; close(): void }
```

Behaviour:

- The cache entry lives at storage key `plunz_switch_cache:<fingerprint>` as `{etag, flags, revision}`. `<fingerprint>` is the first 32 lowercase hex characters of SHA-256(`url` + `"\n"` + `token`), where `url` has its trailing slashes removed. Clients with a different url or token (two projects or environments sharing one origin and storage) therefore use different entries and never read or overwrite each other's cache; a 401 clears only its own entry. The fingerprint is not repeated inside the entry.
- `flags` holds every boolean flag the server returned, not only those in `defaults`, so a flag added to `defaults` later is still resolved from the cache after a 304. `get` is the only place that filters by `defaults`: a flag not listed in `defaults` reads as `false`, and a flag the server did not send falls back to its default. Non-boolean values from the server are ignored.
- The SDK sends `If-None-Match` with the cached ETag.
- The first load happens at creation even when the page is hidden. After that it polls only while the page is visible, and refreshes on `visibilitychange` to visible and on `focus`, debounced to 5 seconds.
- On errors it backs off exponentially up to 5 minutes, with a random jitter of plus or minus 20% on each wait.
- A 401 reverts to `defaults`, drops the cache entry (storage and memory) and subscribers are notified when a value changed. Polling continues: the next request waits the maximum backoff (5 minutes, with the same jitter), and focus or visibility events neither shorten nor restart that wait. Any non-401 outcome ends this state.
- The rollout key is resolved before every request: a string is validated each time, a function is called each time (no memoization), and the default is the stored UUID (a stored value that is not a valid key is replaced by a new UUID). An error, a function that does not settle within 5 seconds, or a value that is not 1 to 128 characters from `[\x21-\x7E]`, means no `X-Switch-Key` header for that request (the request is still sent).
- Requests use `credentials: "omit"` and `referrerPolicy: "no-referrer"`. Response bodies of non-200 responses are cancelled.
- It sends only three headers: `Authorization`, `X-Switch-Key`, `If-None-Match`. No telemetry.
- An OpenFeature adapter is not part of the MVP.

## Packaging and versioning

- One package, `@plunz/switch`, with subpath exports `./client`, `./server`, `./cloudflare`, `./worker` (deprecated alias of `./cloudflare`), `./schema/flags.schema.json`, `./schema/config.schema.json`, and the bin `switch`.
- Zero runtime dependencies. `hono`, `yaml`, `ajv`, and `esbuild` are exact-pinned devDependencies bundled into the committed `dist/`. There is no install or prepare script. CI fails if `dist/` is stale.
- Consumers install by tag: `github:plu-nz/lib.switch#vX.Y.Z`.
- Releases are annotated tags `vX.Y.Z` on `main` that match `package.json`. Tags are never moved.
- In 0.x a minor bump may be breaking. Changes are recorded in [../CHANGELOG.md](../CHANGELOG.md).
- The API (`/v1`) and `schemaVersion` are versioned independently of the package.
