# Switch contract

Version 0.4. Code mirror: [../src/contract.ts](../src/contract.ts) and [../src/rollout.ts](../src/rollout.ts). Test vectors: [../test/vectors.json](../test/vectors.json).

## Names

| Thing | Rule |
| --- | --- |
| project | `^[a-z][a-z0-9]{0,30}$` |
| environment | same as project; `description`, `lifetime`, `expires`, `type`, `variants` and `off` are reserved |
| segment | same as flag |
| flag | `^[a-z][a-z0-9_]{0,62}$` |
| rollout key | 1 to 128 characters from `[\x21-\x7E]` |
| token | `^swt_[A-Za-z0-9_-]{43}$` (32 random bytes, base64url) |
| server token | `^sws_[A-Za-z0-9_-]{43}$` (32 random bytes, base64url) |
| list key | 1 to 128 characters from `[\x21-\x7E]` except `@` |
| segment reference | `@` plus a segment name, e.g. `@beta_testers`; only in `allow`, `deny` |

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
  beta_search:
    dev:  { enabled: true, rollout: 0, allow: [alice], deny: [mallory] }   # key lists, see below
    prod: { enabled: false }
```

The structure is validated by [../schema/flags.schema.json](../schema/flags.schema.json) (JSON Schema draft 2020-12, `$id` `https://github.com/plu-nz/lib.switch/schema/flags.schema.json`): an object with no extra properties and required `project`, `environments` (non-empty, unique), and `flags` (at most 200, names match the flag pattern). Each flag requires `description` (string, 1 to 300 characters) and holds one state per environment. A state has a required boolean `enabled` and an integer `rollout` from 0 to 100 (default 100), and no other keys.

Because a flag object holds both its fields and environment states, the flag-level keys cannot be environment names: `description`, `lifetime`, `expires` (0.8), and `type`, `variants`, `off` (reserved in 0.8, the fields of multivariate flags since 0.9). The same list is `RESERVED_ENVIRONMENTS` in [../src/contract.ts](../src/contract.ts). The schema enforces it with `not: {enum: [...]}` on `environments` items (and on the config's environment names) and a negative lookahead in the flag-level environment pattern; the compiler reports the offending environment by name. An instance that already has an environment with one of these names fails `switch check` until it is renamed.

### Flag types and multivariate flags (0.9)
```yaml
flags:
  checkout_layout:
    description: Checkout layout.
    type: string               # boolean (default) | string | number | json
    variants:
      control: "v1"
      compact: "v2"
    off: control               # served when the flag is disabled
    dev:  { enabled: true, serve: compact }
    prod: { enabled: true, split: { control: 50, compact: 50 }, targets: { compact: ["@beta_testers"] } }
```
- `type` absent or `boolean` is the flag of 0.1 to 0.8 (`enabled`, `rollout`, `allow`, `deny`), unchanged. `variants`, `off` and the state members `serve`, `split` and `targets` are errors on it.
- For `string`, `number` and `json`, `variants` holds 2 to 20 entries named `^[a-z][a-z0-9_]{0,30}$`. Values match the type: a string of at most 1,000 characters; a finite number (integers and decimals are one type; `.inf` and `.nan` are errors); a JSON object or array of at most 4,096 bytes in compact UTF-8 form. All variant values of one project file total at most 256 KiB compact. `off` is required and names a variant.
- A multivariate state has a required `enabled` and none of `rollout`, `allow` or `deny`. When `enabled: true` it needs exactly one of `serve` (a variant name) or `split`; it never has both, and a disabled state may keep either (or neither). `split` maps variant names to integer weights 0 to 100 that sum to 100; an omitted variant weighs 0. `targets` maps variant names to lists of list keys and [segment](#segments-08) references; after expansion a state holds at most 500 distinct keys across its targets, and a key in two variants is an error that names both.
- `lifetime` and `expires` apply as for boolean flags. A multivariate flag is ready to remove when every environment is enabled, serves the same variant, and has no `split` or `targets`.

Evaluation, shared by the server, the TypeScript SDKs and the Python SDK (`variantValue` in [../src/rollout.ts](../src/rollout.ts); cases in [../test/vectors.json](../test/vectors.json) under `multivariate`), for a multivariate state and an optional key:
1. `enabled: false` serves `off`.
2. With a key: a key in `targets[v]` serves `v`.
3. With `split`: without a key it serves `off`, as a boolean rollout under 100 is false without a key. With a key, `b = bucket(flag, key)` (the function of [Rollout](#key-lists), 0 to 99); the variants are taken in ascending code-point order of their names, and the first variant whose cumulative weight exceeds `b` is served.
4. Otherwise it serves `serve`.

The result is the value of the variant, not its name. Changing weights moves only the keys whose bucket crosses a boundary; adding or renaming variants can change the order and so move more keys.

### Lifecycle (0.8)
```yaml
flags:
  new_checkout:
    description: New checkout flow.
    lifetime: temporary        # temporary | permanent; optional
    expires: 2027-02-28        # optional, only with temporary
    dev:  { enabled: true }
    prod: { enabled: true, rollout: 30 }
```
- `lifetime` is optional; absent means unclassified. `expires` is a calendar date `YYYY-MM-DD`, plain or quoted, allowed only with `lifetime: temporary`, and it must exist (`2027-02-30` is an error).
- Neither field reaches the snapshot or the rules document. `switch set`, the toggle workflow and the panel preserve them.
- Findings, from the current files and today's UTC date only: **expired** (`temporary` and `expires` before today); **ready to remove** (not `permanent`, and every environment is all `enabled: true` with `rollout: 100` and no lists; a flag disabled everywhere is not a finding, since without history it looks like a new flag); **unclassified** (no `lifetime`, reported as a count). Permanent flags never have findings. `switch check` prints them (and unused segments) on stderr as `warning:` lines after the `ok:` line and still exits 0; the panel shows them as badges and filters.

### Segments (0.8)
```yaml
project: pallet
environments: [dev, prod]
segments:
  beta_testers:
    description: Pilot stores.
    keys: [k_9f2a, k_77c1]
flags:
  beta_search:
    description: New search.
    dev:  { enabled: true }
    prod: { enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01] }
```
- `segments` is an optional top-level map of one project file, because rollout keys are per app. Each segment has a `description` (1 to 300 characters) and `keys` (unique list keys, at most 500).
- In `allow` and `deny` an item starting with `@` is a reference to a segment of the same file. It must be quoted in YAML (`"@beta_testers"`). A segment cannot reference another segment, and an unknown segment is an error. An unused segment is a `switch check` warning.
- The compiler expands references in place before the key list rules apply: at most 500 distinct keys per list after expansion, a key reached twice is merged, and a key in both lists is an error that names the segment it came through. The snapshot holds only expanded, sorted keys, so snapshots, `/v1/flags`, `/v1/rules` and every SDK are unchanged, and a file that uses neither feature compiles to a byte-identical snapshot.

### Compiler cross-checks (implemented in the compiler front)

- The filename equals `project`.
- Projects are unique across files.
- Every flag defines exactly the environments listed in `environments`, no more and no fewer.
- No duplicate YAML keys.
- No YAML anchors or aliases (including merge keys): every state is written out.
- Files named `*.yml` in the flags directory are an error (use `.yaml`); other non-`.yaml` files are ignored.
- A missing `rollout` becomes 100.
- `expires` needs `lifetime: temporary` and a real date; a segment cannot reference a segment; every `@name` in `allow` and `deny` names a segment of the file (see [Segments](#segments-08)).
- Flag types (see [Flag types](#flag-types-and-multivariate-flags-09)): the variant limits and names, values matching `type`, `off`, `serve`, `split` and `targets` naming variants, weights summing to 100, an enabled state with `serve` or `split` (not both), no key in two targets, at most 500 target keys per state, the 256 KB project total, no boolean fields on a multivariate state and no multivariate fields on a boolean one.
- `allow` and `deny` (see [Key lists](#key-lists)), after expanding segment references: at most 500 keys each, no duplicates within a list, no key in both lists, every key valid for lists, and a list needs a rollout key to matter (a request without a key ignores the lists).

## Snapshot

`.switch/snapshot.json` is deterministic: keys sorted, descriptions dropped, compact JSON.

```json
{"schemaVersion":2,"revision":"<40-hex commit>","projects":{"stock":{"environments":{"dev":{"opening_csv":{"enabled":true,"rollout":100}},"prod":{"opening_csv":{"enabled":false,"rollout":100}}}}}}
```

`revision` is a 40-character lowercase hex commit or `"local"`. Precedence: `--revision` flag, then `GITHUB_SHA`, then `git rev-parse HEAD`, then `"local"`. `createSwitchApp` and `createSwitchWorker` accept `unknown`, validates the snapshot shape at runtime (`schemaVersion` 1, `revision`, names, states), and throws on invalid input, so a JSON import needs no cast.

A state with non-empty `allow` or `deny` carries them in the snapshot, sorted; empty lists are omitted. `schemaVersion` is 2 for every snapshot the compiler writes, except an instance with at least one multivariate flag, which gets 3 (0.9). Servers accept 1, 2 and 3; a snapshot without lists is otherwise identical in versions 1 and 2, and an instance without multivariate flags compiles to the bytes of 0.8. A 0.8 Node server or image rejects version 3 and keeps its last good snapshot, so upgrade every server before adding the first multivariate flag; a Worker is rebuilt with the compiler and needs nothing extra.

A multivariate state in the snapshot is self-contained, with members in this order and every map sorted by key (inside JSON values too), so bodies and ETags are deterministic: `{"type":"string","variants":{"compact":"v2","control":"v1"},"off":"control","enabled":true,"split":{"compact":50,"control":50}}`, plus `targets` (variant to sorted expanded keys) when non-empty. It sits in the environment next to boolean states; a state with a `type` member is multivariate.
### Key lists
`allow` and `deny` are optional arrays of rollout keys on a state. Evaluation, for a flag state and an optional key (shared by the SDK, the server and the panel; see [../src/rollout.ts](../src/rollout.ts)):
1. `enabled: false` is false.
2. With a key: in `deny` is false; then in `allow` is true.
3. `rollout: 100` is true; without a key it is false; otherwise `bucket(key) < rollout`.

Without a key the lists do not apply. Keys are compared exactly (case-sensitive). `GET /v1/flags` applies the lists and never reveals them. The panel shows the counts read-only and preserves the lists on every edit. The cases are in [../test/vectors.json](../test/vectors.json) (`lists`).
### Rules document
The server-side view of one project and environment, for backend SDKs that evaluate locally. Compact JSON, a trailing newline is not part of the body served by `/v1/rules`, but files in the [branch layout](#branch-layout) end with one:
```json
{"schemaVersion":1,"revision":"<40-hex commit or local>","project":"stock","environment":"dev","flags":{"opening_csv":{"enabled":true,"rollout":100}}}
```
Top-level key order is fixed as above; flags are sorted by name; state members are ordered `enabled`, `rollout`, `allow`, `deny`; `allow` and `deny` are written only when non-empty.

Multivariate flags (0.9) go in an optional top-level member `multivariate`, after `flags`, written only when the environment has any: a map of flag name (sorted) to the snapshot state above, members ordered `type`, `variants`, `off`, `enabled`, `serve`, `split`, `targets`. A name is never in both `flags` and `multivariate`. `schemaVersion` stays 1: 0.8 readers ignore the unknown member, so a 0.8 backend keeps reading the document and answers the defaults of the multivariate flags. The schema is [../schema/rules.schema.json](../schema/rules.schema.json), exported as `@plunz/switch/schema/rules.schema.json`. Readers must ignore unknown top-level fields. The golden text and ETag are in `vectors.json` (`rules`, and `multivariateInstance.rules` with a multivariate member).
### Branch layout
`switch compile <dir> --out <file> --branch-dir <dir>` also writes the layout published to the snapshot branch: `snapshot.json`, `instance.json` (when the instance configuration exists), and `<project>/<env>.json` (the rules document), each ending with a newline.
## HTTP API

The origin is the address of the instance (`address` in `switch.config.yaml`); the package has no default origin. One origin serves the flag API and, from 0.3, the panel.

Reserved paths. `/` and `/panel/` answer `404 not_found` for every method, like any unknown path, unless the instance enables the panel (see [Panel](#panel)): then `/`, `/panel/assets/*`, `/panel/auth/*`, and `/panel/api/*` are the panel and every other path outside `/v1/` and `/healthz` stays `404 not_found`.

### Server and runtimes
- `createSwitchApp(snapshot, { secret, panel? })` (`@plunz/switch/server`) returns a Hono app implementing this whole API. It is runtime-neutral: it uses only the Fetch API and WebCrypto. `secret(name, c)` returns the token hash stored for `SWITCH_TOKEN_<PROJECT>_<ENV>`, or `undefined`; `c` is the Hono context of the request, for runtimes whose secrets are per request. `parseSnapshot` is exported from here too.
- `createSwitchWorker(snapshot, panel?)` (`@plunz/switch/cloudflare`; `panel` is optional, see [Panel](#panel)) returns `{ fetch(request, env) }` and reads each secret from the Worker `env`. Its responses are the same as in 0.1.0. `@plunz/switch/worker` is a deprecated alias of `./cloudflare`, kept through 0.x.
- `createSwitchNodeServer(options)` (`@plunz/switch/node`) serves the same app on `@hono/node-server`. `options.source` is `{ file }` (a compiled snapshot), `{ github: { repository, branch?, token?, app?, fetch?, apiBase? } }` (reads `snapshot.json` from the snapshot branch, default `switch-snapshot`; the credentials default to the environment, see below; none for a public repository) or `{ snapshot }` (fixed; the call returns the server at once, otherwise a promise). Secrets are read from `process.env` at every request (`options.env` replaces it); `panel` is optional and means what it does on Cloudflare. The first read must succeed, otherwise the call throws. After that a file or GitHub source is polled every `pollIntervalMs` (default 30000, `0` turns it off): GitHub with `If-None-Match`, so an unchanged branch costs a 304, and the file by content. The GitHub source is the backend SDK's `fromGitHub` reader: a token, or a read-only GitHub App (`app: { appId, privateKey, installationId? }`, the installation token created, refreshed and re-minted once after a 401), and after a failed poll the next one waits with exponential backoff up to five minutes, or as long as GitHub asked for (`Retry-After`, `x-ratelimit-reset`, 60 seconds on a secondary limit). The environment gives the credentials when `token` and `app` are absent: `SWITCH_GITHUB_TOKEN`, or `SWITCH_GITHUB_APP_ID` (the App ID or the client ID), `SWITCH_GITHUB_APP_PRIVATE_KEY` (PEM) or `SWITCH_GITHUB_APP_PRIVATE_KEY_FILE` (a path), and optionally `SWITCH_GITHUB_APP_INSTALLATION_ID`; setting both a token and an App is an error. A changed, valid snapshot goes live without a restart. A failed fetch, a malformed file or an invalid snapshot leaves the last good snapshot in place and is reported once to `onError` (default: one line on stderr with the message only; no token, key or request data). The returned server has `fetch(request, env?)`, `revision()`, `refresh()`, `listen()` (default `127.0.0.1:8787`) and `close()`. The instance data of the panel is read once at start; changing it needs a restart.
- The container image `ghcr.io/plu-nz/switch:<version>` runs `switch serve` on distroless Node 24 as a non-root user, for linux/amd64 and linux/arm64. It listens on `0.0.0.0:8787` and is configured through the environment variables of `switch serve`.
- Every runtime adapter must pass the conformance suite ([../test/conformance.ts](../test/conformance.ts)).

### GET /v1/flags

Request headers: `Authorization: Bearer <token>` (required), `X-Switch-Key` (optional rollout key), `If-None-Match` (optional).

**200** body `{"flags":{...},"revision":"<sha>"}`: flag names sorted, no whitespace. Values are booleans for boolean flags and, since 0.9, the evaluated value of a multivariate flag: a string, a number, an object or an array (keys sorted at every level). 0.8 browser clients ignore non-boolean values and use their defaults. An instance without multivariate flags answers the same bytes as before. It never contains the project, the environment, or rules.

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

### GET /v1/rules
Request headers: `Authorization: Bearer <server token>` (required), `If-None-Match` (optional). The token selects the project and environment; the response is that rules document. Headers: `Content-Type: application/json`, `ETag` (strong, SHA-256 of the body), `Cache-Control: private, no-cache`, `Vary: Authorization`. A matching `If-None-Match` answers 304. There is no CORS (the endpoint is for backends): other methods answer 405 with `Allow: GET, HEAD`. A client token (`swt_`) on `/v1/rules`, or a server token on `/v1/flags`, is a 401. Errors follow [Errors](#errors).
### GET /healthz

No token. Returns `{"ok":true,"revision":"<sha>"}` with `Cache-Control: no-store`.

### Logging

The server and the adapters never call `console.*` and never log headers. Consumers set `observability.enabled: false` and `workers_dev: false` in their wrangler configuration.

## Tokens

`switch token <project> <env>` prints the token, its hash, and the secret name. It writes nothing.

- Hash: lowercase hex SHA-256 of the whole token string.
- One Worker secret per token, named `SWITCH_TOKEN_<PROJECT>_<ENV>` in uppercase. Its value is the hash.
- Lookup: validate the token format, hash it, and compare in constant time against every project and environment pair in the snapshot. A secret is trimmed and lowercased first; a value that is not exactly 64 lowercase hex characters then counts as missing. A pair without a (valid) secret is unreachable. If the hash matches more than one pair the request is answered 401.

### Server tokens
`switch token <project> <env> --server` prints an `sws_` token, its hash and the secret name `SWITCH_SERVER_TOKEN_<PROJECT>_<ENV>`. Hashing and lookup are the same as for client tokens, against a separate secret set. `switch provision --server <p/e>[,...]` creates them (idempotent, opt-in); `--rotate-server` replaces them. Server tokens are never put in browsers.
## Panel

The panel is the web app that edits the flags in the instance repository. It is part of the same Worker and address as the flag API and is off unless the Worker is built with `panel` options. Everything below `/panel/` is internal to the package: it is versioned with the package, not with `/v1`, and may change in a minor release.

### Enabling it
- `createSwitchWorker(snapshot, { instance, assets? })` and `createSwitchApp(snapshot, { secret, panel: { instance, assets? } })`. `instance` is the content of `.switch/instance.json` (validated; the Worker throws when it is invalid). `assets` maps request paths to files (`"/"` is the page, `"/panel/assets/<file>"` its assets; `{ body, contentType }`); the default is a placeholder page with no scripts, and an empty map serves no page. `fetch` (the GitHub transport), `now`, and `wait` (the pause while GitHub computes whether a pull request merges) are injectable for tests; `githubApi` and `githubWeb` override the GitHub endpoints.
- Without `panel` the app behaves exactly as in 0.2: `/` and everything under `/panel/` answer `404 not_found`. With `panel`, `/v1/*` and `/healthz` are unchanged: they never read or set cookies (a conformance test checks it), and the conformance suite runs in both modes.
- Runtime secrets, read through the same resolver as the token hashes (Worker secrets on Cloudflare): `SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET` (the GitHub App), and `SWITCH_SESSION_KEY` (32 random bytes, base64url). When any is missing or malformed, `/panel/auth/*` and `/panel/api/*` answer `503 not_configured`.

### Instance data (`.switch/instance.json`)
`switch compile <dir> --out <file>` also writes `instance.json` in the directory of `<file>` when it finds the instance configuration: `--config <file>`, else `switch.config.yaml` in the parent of `<dir>`. A missing explicit `--config`, an invalid config, or a config that disagrees with the flags files (the same cross-checks as `switch check`) fails the command and writes nothing. Without any config nothing extra is written. The file contains no secrets:

```json
{
  "schemaVersion": 1,
  "repository": "owner/name",
  "address": "https://switch.example.com",
  "environments": { "dev": { "change": "direct", "emergency_off": false } }
}
```
`environments` keeps the order of the config.

### Single-page app and assets
- `GET /` is the app's `index.html` (`Cache-Control: no-store`); `GET /panel/assets/<name>` are its files. File names carry a content hash, so they are served `Cache-Control: public, max-age=31536000, immutable`. Every response carries the strict CSP (`default-src 'self'`, no inline script or style) and no cookie.
- The default assets are built into the package (`src/panel-ui/`, embedded as a generated module, about 40 KB gzipped in total, budget 150 KB). They include a web app manifest and PNG icons. `assets` replaces them; an empty map serves no page.
- First request of the app: `GET /panel/api/session`; `401` shows the sign-in link (`GET /panel/auth/login`), and `/?auth=failed` reports a failed sign-in. Requests are sent one at a time so that a token refresh cannot race.
- Language: `plunz_locale` cookie value (`en`, `pt`, `es`) is honoured when the user has not picked one in the selector; the selector (localStorage) wins over it, and the device language is the fallback.

### Sign-in and session
- `GET /panel/auth/login` redirects to GitHub's authorize URL with `client_id`, `redirect_uri` (`<address>/panel/auth/callback`), a random `state`, and a PKCE S256 `code_challenge`. The `state` and the verifier travel in the cookie `switch_oauth` (AES-GCM encrypted, `Path=/panel/auth/; Secure; HttpOnly; SameSite=Lax; Max-Age=600`).
- `GET /panel/auth/callback` checks `state` against that cookie, exchanges the code (with the verifier and the client secret) for the user's access and refresh tokens, reads the user, sets the session cookie, clears `switch_oauth`, and redirects to `/`. Any failure redirects to `/?auth=failed`.
- The session is the cookie `switch_session`: the tokens, their expiry, the login, and the avatar URL in one AES-GCM payload sealed with `SWITCH_SESSION_KEY` (the cookie name is authenticated data). Attributes: `Path=/panel/; Secure; HttpOnly; SameSite=Strict`. No server-side storage; tokens never reach the browser's scripts.
- An expired access token is refreshed transparently and the cookie is rotated. A failed refresh, a cookie that does not decrypt, or a GitHub `401` ends the session (`401 unauthorized` and the cookie is cleared). Refresh tokens are single use, so two requests racing on an expired token can sign the user out; a client should make its first call a single `GET /panel/api/session`.
- `POST /panel/auth/logout` clears the cookie and asks GitHub to revoke the token (best effort).
- Every panel call acts with the user's own token, so commits and pull requests are authored by that user.

### Request protection
Requests that change state (`POST /panel/api/changes`, `POST /panel/api/pulls/<number>/merge|close|update`, `POST /panel/auth/logout`) must be `POST`, carry `Content-Type: application/json`, an `Origin` equal to the origin of `address`, and the header `X-Switch-Panel: 1`; otherwise `403 forbidden`. Panel responses carry `Cache-Control: no-store` (assets under `/panel/assets/` are `public, max-age=31536000, immutable`, the page is `no-store`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and a Content Security Policy of `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://avatars.githubusercontent.com data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` (no inline scripts).

### Panel API
All bodies are JSON. Errors are `{ "error": <code>, "problems"?: string[], "fallback"?: "pull_request" }`: `bad_request` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `method_not_allowed` 405, `conflict` 409, `branch_protected` 409 (with `fallback`), `invalid` 422 (with `problems`), `upstream` 502, `not_configured` 503, `internal` 500. Types are in [../src/contract.ts](../src/contract.ts) (`Panel*`).
- `GET /panel/api/session`: `{ login, avatarUrl }`.
- `GET /panel/api/state`: reads `main` live from GitHub (not the snapshot): `{ repository, revision, canPush, environments, projects, invalid, pullRequests }`. Each project has the blob `sha` of `flags/<project>.yaml`, its `environments`, its `flags` and, when the file has segments, `segments` (name to `{ description, keys, used }`: the key count and whether a list references it, never the keys). A flag has `description`, `findings` (always present: `expired` and/or `ready_to_remove`, computed at the Worker's UTC date), `lifetime` and `expires` when set, and `states` per environment (`rollout` always present, 100 on a multivariate flag; `allow` and `deny` are the counts of distinct keys after expanding segments, `allowSegments` and `denySegments` the sorted names referenced). A multivariate flag also has `type`, `variants` (name to value) and `off`, and its states `serve` or `split` and `targets` as written in the file (keys and `@segment` references), since the panel edits them; JSON values are shown, never edited. `invalid` lists files that fail validation. `pullRequests` are the open pull requests labelled `switch`, each with `number`, `title`, `url`, `author`, `createdAt`, the head commit `sha`, and `conflicting` (true when GitHub reports a conflict with `main`; looked up for the first 20, unknown counts as false).
- `POST /panel/api/changes`: one change per request, `type` one of `set` (`environment`, `flag`, and `enabled`, `rollout`, `serve`, `split` and/or `targets`: `serve` or `split` (not both) and `targets`, the whole map, `{}` removes it, only on multivariate flags; `rollout` only on boolean ones), `create_flag` (`flag`, `description`, optional `lifetime`, `expires`, `states`; for a string or number flag also `flagType`, `variants` and `off`, and a state may carry `serve`; JSON flags are written in YAML and not accepted),  `describe_flag` (`flag`, `description`, optional `lifetime` and `expires`: absent leaves the field, `null` removes it), `delete_flag`, or `create_project`. Every type except `create_project` carries `project` and the blob `sha` it was based on; a mismatch is `409 conflict` and the client reloads the state. Unknown fields are `400`. The user must have push access (`403` otherwise). The result is `{ route, file, sha, commit: { sha, url }, pullRequest?: { number, url, branch } }`.
- `GET /panel/api/pulls/<number>`: what accepting a pull request would change: `{ number, title, url, sha, files, environments, mergeable }`. `environments` are those in which a flag state changes between the merge base and the head (a new flag counts every environment), in the order of the config; `mergeable` is GitHub's answer (`null` while it computes). Subject to the guards below.
- `POST /panel/api/pulls/<number>/merge`, `.../close`, `.../update`: accept (merge), discard (close), or rewrite on top of `main` a pull request the panel opened. The body is exactly `{ sha }`, the head commit the client showed; the answer is `{ action: "merged" | "closed" | "updated", number, commit?, sha?, updated? }` (`commit` is the merge commit on `main`, `sha` the new head after an update, `updated` is true when a merge first updated a conflicting branch). See [Pull requests from the panel](#pull-requests-from-the-panel).
- `GET /panel/api/deploys?sha=<40 hex>`: `{ sha, live, run }`: the latest `deploy.yml` run for that commit (or `null`), and `live`, true when this Worker's snapshot was compiled from that commit.

### Pull requests from the panel
Everything here acts with the signed-in user's token, so GitHub's permissions, required reviews, and branch protection apply. The panel adds no GitHub App permission (Contents and Pull requests write already cover it).
- **Guards**, for preview, merge, close, and update: the user has push access (`403`); the pull request exists (`404`) and is open (`409 conflict`); it has the label `switch`, targets `main`, comes from the instance repository (no forks), has a head branch starting with `switch/`, and changes only `flags/<name>.yaml` files, none removed (`422 invalid` with a problem); and its head commit equals the `sha` sent (`409 conflict`, the client reloads).
- **Merge.** Before merging, every flags file at the head is validated like `switch check` (`422` with the problems). A pull request GitHub reports as conflicting is updated first (below). The merge sends the head `sha` and tries squash (the pull request title is the commit title), then merge commit, then rebase, moving on only when the repository refuses a method (`405`). A head that moved (`409`) is `conflict`. A rejection by branch protection, a ruleset, or a required review is `409 branch_protected` without `fallback`: approval has to happen on GitHub. While GitHub still computes `mergeable`, the panel retries up to four times a second apart, then answers `422` asking to try again. After a merge or a close the `switch/...` branch is deleted; a failure (including 404 or 422, already deleted) is ignored.
- **Update.** (Lifecycle edits are replayed like descriptions, and a pull request that edits `segments` is refused: resolve it by hand.) The change is replayed on the current `main`, not merged: for each changed flags file, the panel reads it at the merge base of `main` and the head, at the head, and on `main` now, and turns base to head into flag operations (add a flag, delete one, change a description, change `enabled` or `rollout` in an environment), then applies them to the text on `main` with the comment-preserving editors and validates the result. Nothing is stored in the pull request, so older pull requests work. An operation is skipped when `main` already holds its result. A real conflict, where `main` changed the same flag, environment, and field to another value, or created the flag with another definition, or deleted the flag, is `409 conflict` with a problem naming it; nothing is written. A change to `allow`/`deny` keys, to the project, or to the environments is `422` (resolve it on GitHub). When `main` already holds the whole change the answer is `422` ("discard the pull request"). The branch is then replaced by one commit, authored by the user's token, whose parent is the head of `main` and whose tree is that of `main` plus the replayed files: blob, tree, and commit through the git data API, then one forced update of the `switch/...` ref (never `update-branch`, and never two-step pushes). The branch must still be at the `sha` sent.
- The merge, close, and update calls are refused when the pull request is not one of the panel's, so the panel cannot be used to merge arbitrary pull requests.

### Routing of a change
- `direct` environments commit to `main` through the contents API; `pull_request` environments create the branch `switch/<login>/<UTC timestamp>` (for example `switch/ana/20260304T050607089Z`), commit there, and open a pull request labelled `switch` (the label is created when missing; failing to label does not fail the change).
- `set` follows the policy of its environment. `create_flag`, `describe_flag`, and `delete_flag` go through a pull request when any environment of the project is `pull_request`, else directly. `create_project` is always a pull request and writes `flags/<project>.yaml` with the configured environments and no flags. `route: "pull_request"` forces a pull request.
- `route: "emergency_off"` on a `set` commits directly even in a `pull_request` environment, only when that environment has `emergency_off: true` and the change is exactly `enabled: false` (no `rollout`); otherwise `422 invalid`.
- When branch protection or a repository rule rejects a direct commit the answer is `409 branch_protected` with `fallback: "pull_request"`; the client may repeat the change with `route: "pull_request"`.
- Commit messages follow the toggle workflow: `flags: set stock/dev/opening_csv enabled=false rollout=50`, `flags: set stock/dev/checkout_layout serve=compact`, `flags: set stock/dev/checkout_layout split=compact:50,control:50` (a `targets` change adds `targets=<number of keys>`), `flags: create stock/new_ui`, `flags: describe stock/new_ui`, `flags: delete stock/new_ui`, `flags: create project shop`. A pull request's title is its commit message.
- `delete_flag` is refused (`422`) while the flag is on in any environment. Every change is validated with the rules of `switch check` before anything is written, and a change that would not alter the file is refused.
- Edits keep comments and formatting; new flags are appended, deleting a flag removes the comment lines directly above it. A `serve`, `split` or `targets` change rewrites that one state in the canonical flow form (`{ enabled: true, split: { a: 50, b: 50 }, targets: { a: ["k"] } }`; comments inside the state are lost, the line's trailing comment stays); `enabled` alone is still an in-place edit. A new string or number flag is written as `type`, `variants` (block style), `off`, then one state per environment, `{ enabled: false, serve: <off> }` unless the request gives one.
- **Multivariate flags in pull requests.** The replay of an update reads `serve`/`split` (one rule per state) and `targets` as field-level operations next to `enabled` and `rollout`: main changing the same field to another value is a conflict, a value main already holds is applied. A pull request that changes `type`, `variants` or `off` of an existing flag, or adds a JSON flag, is not replayed (`422`: resolve it by hand on GitHub).

- **The generated toggle workflow.** `create_project`, `create_flag`, and `delete_flag` also rewrite `.github/workflows/toggle.yml` so its dropdowns list the flags of the new state. The file must exist on `main` with the marker `# switch:generated toggle-workflow` on its first line and a release pin; otherwise the panel leaves it alone and says nothing. Both files go into one commit, made through the git data API (blobs, a tree on top of the current `main`, a commit, then a ref update that is not forced and expects `main` to still be where the flags file was read). The blob SHA guarantee for the flags file therefore still holds, and a `main` that moved gives `409 conflict`. The same commit goes onto the pull request branch for a pull request route. When GitHub refuses the workflow file (the App lacks the `workflows` permission, or the path is protected, answers `403`, `404`, or `422`), the panel commits the flags file alone with the contents API and returns `"warning": "toggle_workflow"` in the result; the page tells the user to run `switch workflows toggle --write`. A flag change never fails because of the workflow file.
- **Pull requests and the workflow.** Accept and update allow `.github/workflows/toggle.yml` next to `flags/*.yaml` in a pull request, and nothing else. Update regenerates the workflow from the replayed state instead of diffing it. Accept requires the file at the head to be exactly what Switch generates for the flags at the head, and the file on `main` to still carry the marker; otherwise `422`.
### Validation in the Worker
Workers forbid `eval` and `new Function`, so the server never compiles a schema at runtime: `scripts/gen-validator.mjs` generates a standalone validator from `schema/flags.schema.json` into `src/flags/validator.generated.ts` (committed, regenerated by `pnpm build`, and tested for freshness). A parity test checks that it and runtime Ajv (used by the CLI) accept and reject the same inputs. `yaml` is bundled into the server output, and a test fails when `dist/server` or `dist/runtimes/cloudflare` contains `eval` or `new Function`.

## Instance configuration

`switch.config.yaml` describes one Switch instance. It is optional: `switch check` validates it and `switch compile` reads it to write `.switch/instance.json` (the server never reads the file itself). The structure is validated by [../schema/config.schema.json](../schema/config.schema.json) (JSON Schema draft 2020-12, `$id` `https://github.com/plu-nz/lib.switch/schema/config.schema.json`, exported as `@plunz/switch/schema/config.schema.json`). The same YAML rules as flags files apply: no duplicate keys, no anchors or aliases.

```yaml
version: 1
repository: plu-nz/ops.switch        # owner/name of the instance repository
address: https://switch.plu.nz       # public origin: flag API and, from 0.3, the panel
# panel_address: https://panel.switch.plu.nz   # optional; accepted, unused
runtime: cloudflare                  # cloudflare (default), node, or none
snapshot_branch: switch-snapshot     # optional: where CI publishes the branch layout
cloudflare:
  worker_name: switch
  account_id_var: CLOUDFLARE_ACCOUNT_ID   # name of the GitHub variable that holds the account ID
environments:
  dev:  { change: direct,       emergency_off: false }
  prod: { change: pull_request, emergency_off: true }
```

| Field | Rule |
| --- | --- |
| `version` | `1` |
| `repository` | `^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}$` |
| `address`, `panel_address` | an `https://` origin: host and optional port, no path, query, or trailing slash |
| `runtime` | `cloudflare`, `node`, or `none`. `cloudflare` (the settings object) is required for `cloudflare` and not allowed for the others |
| `snapshot_branch` | optional, `^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$`, not `main` |
| `cloudflare.worker_name` | `^[a-z0-9][a-z0-9-]{0,62}$` |
| `cloudflare.account_id_var` | `^[A-Za-z_][A-Za-z0-9_]{0,99}$` |
| `environments` | at least one; names follow the environment rule (the reserved names above are not allowed); each needs `change` (`direct` or `pull_request`) and `emergency_off` (boolean) |

With `node` or `none`, `instance-deploy` does nothing. With `none` there is no panel; with `node` the panel is optional (`switch serve --panel`). The snapshot branch and `/v1/rules` still serve backends. `change` and `emergency_off` are validated in 0.2 and enforced by the panel in 0.3. `switch check` cross-checks the config against the flags files: every environment used by any flags file must be listed in `environments`, and every listed environment must be used by at least one flags file. Both errors are prefixed `switch.config.yaml:`. No other fields are accepted. The patterns above are `REPOSITORY_RE`, `WORKER_NAME_RE`, and `VARIABLE_NAME_RE` in [../src/contract.ts](../src/contract.ts); a test keeps them equal to the schema.

## CLI

The package bin `switch` (`dist/compiler/cli.js`, Node 24). Syntax is fixed:

```
switch check <dir> [--config <file>]
switch compile <dir> --out <file> [--revision <sha>] [--branch-dir <dir>] [--config <file>]
switch token <project> <env> [--server]
switch set <dir> --project <p> --env <e> --flag <f> [--enabled true|false]
           [--rollout <0-100> | --serve <variant> | --split <variant>:<weight>,...]
switch config get <key> [--config <file>]
switch init <dir> [--repository <owner/name>] [--address <https-origin>] [--worker-name <name>]
            [--project <name>] [--environments <a,b>] [--owner <@user>] [--account-id-var <NAME>] [--runtime cloudflare|node|none]
switch provision [<dir>] [--account-id <id>] [--rotate <project/env>[,...]] [--github | --no-github]
                 [--panel [--client-id <id>] [--rotate-panel]] [--server <p/e>[,...]] [--rotate-server]
switch workflows toggle [<root>] [--write | --check]
switch github-app (--org <org> | --user) [--backend] [--address <https-origin>] [--name <name>] [--config <file>]
switch github-app (--org <org> | --user) [--address <https-origin>] [--name <name>] [--config <file>]
switch serve (--snapshot <file> | --github <owner/name> [--branch <name>]) [--port <n>] [--host <addr>]
             [--poll <seconds>] [--panel [--instance <file>]]
```

- `<dir>` holds the `<project>.yaml` flags files (non-`.yaml` files are ignored, except `*.yml`, which is an error).
- `check` validates every file and the cross-checks, and writes nothing. It also validates the instance configuration: `--config <file>` names it (a missing file is an error); without the option it checks `switch.config.yaml` in the parent directory of `<dir>` (so `flags/` next to `switch.config.yaml`) when that file exists, and skips it otherwise. Problems from the config are prefixed `switch.config.yaml:`. When everything is valid it also prints lifecycle and segment warnings on stderr after the `ok:` line (see [Lifecycle](#lifecycle-08)); they never change the exit code. The date comes from the system clock in UTC.
- `compile` writes the snapshot (plus a trailing newline) to `<file>`, creating parent directories, and `instance.json` next to it when a config is found (see [Instance data](#instance-data-switchinstancejson)). `--revision` takes a 40-hex commit or `local`; anything else is a usage error.
- `token` prints the token, its hash and the secret name; it writes nothing.
- `set` changes one flag in `<dir>/<project>.yaml` and re-validates. A boolean flag takes `--enabled` and/or `--rollout`; a multivariate flag takes `--enabled`, `--serve <variant>` (replaces a split) or `--split a:50,b:50` (replaces a serve, weights are whole numbers summing to 100); `--rollout` on a multivariate flag, and `--serve` or `--split` on a boolean one, fail with a message. Comments and formatting stay: `enabled` is edited in place, while `--serve` and `--split` rewrite the one state as `{ enabled: ..., serve: ..., targets: ... }` (the targets are kept). At least one option is required, and `--serve` and `--split` are exclusive. `--project`, `--env` and `--flag` must match the name rules above (and `--env` may not be a reserved name) before any path is built; otherwise it is a usage error.
- `config get <key>` prints one value of `switch.config.yaml` (default `./switch.config.yaml`, or `--config`) and a newline, after validating the file. Keys: `repository`, `address`, `panel_address`, `runtime`, `worker_name`, `account_id_var`, and `environments` (one name per line). An unset key (`panel_address`) or an invalid file is exit 1; an unknown key is a usage error. The reusable workflows read the config through it.
- `init <dir>` scaffolds an instance for the Cloudflare runtime and refuses, writing nothing, when any target file exists. It writes `switch.config.yaml`, `flags/<project>.yaml`, `src/index.ts`, `wrangler.jsonc` (custom domain from the address host, `workers_dev` and `preview_urls` off, observability off), `package.json` (pins `@plunz/switch` to the release tarball `https://github.com/plu-nz/lib.switch/releases/download/v<version>/plunz-switch-<version>.tgz`, where `<version>` is the CLI's own), `pnpm-workspace.yaml`, `tsconfig.json`, `.gitignore`, `.github/CODEOWNERS`, four caller workflows (`integration.yml`, `deploy.yml`, `toggle.yml`, `cleanup.yml`, calling the reusable workflows pinned at `@v<version>`), `README.md`, and `AGENTS.md`. Every answer is a flag; a missing one is prompted for when a terminal is present, and otherwise defaults (`--worker-name switch`, `--project example`, `--environments dev,prod`, `--account-id-var CLOUDFLARE_ACCOUNT_ID`, `--owner @<repository owner>`) apply. `--repository` and `--address` have no default. In the generated config `prod` is `pull_request` with `emergency_off: true`; every other environment is `direct` with `emergency_off: false`. The templates are bundled in the CLI. It writes no lockfile: run `pnpm install` and commit it.
- The panel App registered by `github-app` asks for `workflows: write` (the backend App does not). It is used only to rewrite `.github/workflows/toggle.yml`; see the panel section.
- `workflows toggle [<root>]` (default `.`) renders the generated `.github/workflows/toggle.yml` from `<root>/flags/*.yaml` and `<root>/switch.config.yaml` and prints it. `--write` writes it; `--check` exits 1 when the file is missing or out of date. A file whose first line is not the marker `# switch:generated toggle-workflow` is customized: it is never rewritten and the command only says so (exit 0). The file keeps the `@v<version>` pin it already has; a new file uses the CLI's version. `switch check` prints a warning (never a failure) when the generated file is out of date.
- `provision [<dir>]` (default `.`) creates the Cloudflare side for the instance in `<dir>` through the Cloudflare API. `CLOUDFLARE_API_TOKEN` (for this run only; never an argument, never written) and the account ID (`--account-id` or `CLOUDFLARE_ACCOUNT_ID`) are required. It checks that a zone of the address host (the host or a parent domain) is in the account, then sets one Worker secret `SWITCH_TOKEN_<PROJECT>_<ENV>` (value: the token hash) for each project and environment of the flags files that has none, and prints the raw tokens once. It is idempotent: existing secrets are skipped, so a second run changes nothing and prints no token. `--rotate stock/prod` (comma separated for several) replaces those secrets and prints the new tokens; an unknown pair is a usage error. If the Worker does not exist yet it sets nothing, prints that the first push to `main` deploys it, and exits 1; run it again after that deploy. For GitHub it needs the repository secret `CLOUDFLARE_API_TOKEN` and the repository variable named by `cloudflare.account_id_var`: with `--github` it sets them with `gh` (the secret through stdin; the secret then holds the token of this run), with `--no-github` it prints the `gh` commands, and with neither it asks when `gh` is authenticated and a terminal exists, and prints the commands otherwise. The provisioning token needs Account Workers Scripts Edit and Zone Read; the deploy token is never minted by Switch (see [adopting.md](adopting.md)).
- `provision --panel` also sets the panel's three Worker secrets. `SWITCH_SESSION_KEY` is generated (32 random bytes, base64url) and never shown. `SWITCH_GITHUB_CLIENT_ID` comes from `--client-id`, the environment variable of the same name, or a prompt; `SWITCH_GITHUB_CLIENT_SECRET` from its environment variable or a hidden prompt (it is never a flag, never echoed, never written to disk). Inputs are asked only when a secret must be written, and before anything is written. Existing secrets are skipped; `--rotate-panel` replaces all three, and replacing the session key signs everyone out of the panel. `--client-id` and `--rotate-panel` need `--panel`.
- `github-app --backend` registers the read-only backend App instead (Contents and Metadata read, no callback URL, no webhook) and prints the steps for the SDK.
- `github-app (--org <org> | --user)` prints a prefilled GitHub App registration URL (`https://github.com/organizations/<org>/settings/apps/new?...` or `https://github.com/settings/apps/new?...`) and the next steps; it makes no network call and writes nothing. Query parameters (names from the GitHub page "Registering a GitHub App using URL parameters"): `name` (default `Switch <host>`, at most 34 characters), `description`, `url` (the address), `callback_urls[]` (`<address>/panel/auth/callback`), `request_oauth_on_install=false`, `public=false`, `webhook_active=false`, and the permissions `contents=write`, `pull_requests=write`, `actions=read`, `metadata=read`. GitHub has no parameter for expiring user tokens, so the next steps say to keep that option on. The address defaults from `switch.config.yaml` in the current directory (or `--config`).
- `serve` runs the Node server in the foreground until SIGINT or SIGTERM (exit 0), and prints one line with the revision and address on stderr. Give exactly one source: `--snapshot <file>` or `--github <owner/name>` (`snapshot.json` on `--branch`, default `switch-snapshot`). Defaults: port 8787, host `127.0.0.1`, poll 30 seconds (`0` is off). Each flag has an environment variable: `SWITCH_SNAPSHOT_FILE`, `SWITCH_GITHUB_REPOSITORY`, `SWITCH_SNAPSHOT_BRANCH`, `SWITCH_PORT` (or `PORT`), `SWITCH_HOST`, `SWITCH_POLL_SECONDS`; the flag wins. `SWITCH_GITHUB_TOKEN` is the GitHub token (contents read) for a private repository, or the `SWITCH_GITHUB_APP_*` variables of a read-only App (see `createSwitchNodeServer`) in its place, and the token hashes `SWITCH_TOKEN_*` and `SWITCH_SERVER_TOKEN_*` come from the environment. `--panel` turns the panel on with the instance data from `--instance <file>`, else `instance.json` beside the snapshot file, else `instance.json` on the branch; the panel secrets (`SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET`, `SWITCH_SESSION_KEY`) are read from the environment too.
- Exit codes: 0 ok, 1 validation or runtime error (invalid flags files, unknown flag or environment, nothing to set, value out of range), 2 usage error (unknown command or option, missing or malformed argument, invalid name or `--revision`).

## Client SDK

Types: [../src/contract.ts](../src/contract.ts) (`SwitchClientOptions`, `SwitchClient`).

```ts
createSwitchClient<D extends Record<string, boolean | string | number | JsonObject | JsonArray>>(opts: {
  url: string;                // required: origin of your Switch instance; no default
  token?: string;             // absent: defaults only, never calls fetch
  defaults: D;
  key?: string | (() => string | Promise<string>); // default: random UUID stored at "plunz_switch_key"
  storage?: Pick<Storage, "getItem" | "setItem"> | null; // default localStorage else memory
  pollMs?: number;            // default 30_000
  fetch?: typeof fetch;
}): { get<K extends keyof D>(k: K): D[K]; subscribe(fn: () => void): () => void;
      ready: Promise<void>; refresh(): Promise<void>; close(): void }
```

Behaviour:

- The cache entry lives at storage key `plunz_switch_cache:<fingerprint>` as `{etag, flags, revision}`. `<fingerprint>` is the first 32 lowercase hex characters of SHA-256(`url` + `"\n"` + `token`), where `url` has its trailing slashes removed. Clients with a different url or token (two projects or environments sharing one origin and storage) therefore use different entries and never read or overwrite each other's cache; a 401 clears only its own entry. The fingerprint is not repeated inside the entry.
- `flags` holds every value the server returned (boolean, string, number, array, object), not only those in `defaults`, so a flag added to `defaults` later is still resolved from the cache after a 304. `get` is the only place that filters by `defaults`: a flag not listed in `defaults` reads as `false`, and a flag the server did not send falls back to its default. **Kind matching (0.9):** the type of the default is the type the app expects, one of boolean, string, number, array or object; a server value of another kind (including `null`) reads as the default, so a flag that changes type never reaches code that expects the old one. `get(flag)` takes no key: the server evaluates with the client's own rollout key. 0.8 clients ignore non-boolean values and keep serving the defaults of multivariate flags.
- The SDK sends `If-None-Match` with the cached ETag.
- The first load happens at creation even when the page is hidden. After that it polls only while the page is visible, and refreshes on `visibilitychange` to visible and on `focus`, debounced to 5 seconds.
- On errors it backs off exponentially up to 5 minutes, with a random jitter of plus or minus 20% on each wait.
- A 401 reverts to `defaults`, drops the cache entry (storage and memory) and subscribers are notified when a value changed. Polling continues: the next request waits the maximum backoff (5 minutes, with the same jitter), and focus or visibility events neither shorten nor restart that wait. Any non-401 outcome ends this state.
- The rollout key is resolved before every request: a string is validated each time, a function is called each time (no memoization), and the default is the stored UUID (a stored value that is not a valid key is replaced by a new UUID). An error, a function that does not settle within 5 seconds, or a value that is not 1 to 128 characters from `[\x21-\x7E]`, means no `X-Switch-Key` header for that request (the request is still sent).
- Requests use `credentials: "omit"` and `referrerPolicy: "no-referrer"`. Response bodies of non-200 responses are cancelled.
- It sends only three headers: `Authorization`, `X-Switch-Key`, `If-None-Match`. No telemetry.
- An OpenFeature adapter is not part of the MVP.

## Backend SDK
`@plunz/switch/backend` ([../src/backend/](../src/backend/README.md)) is the SDK for servers. It holds a local copy of the [rules document](#rules-document) of one project and environment and answers `isEnabled` synchronously with the shared [evaluation](#key-lists) (the pure SHA-256 of the client SDK, so it needs no WebCrypto digest and no Node API: Workers, Node, Bun and Deno).
```ts
createSwitchBackend<D extends Record<string, boolean | string | number | JsonObject | JsonArray>>({
  project, environment, defaults,   // defaults: D, required
  source,                           // fromServer({ url, token }) or fromGitHub({ repository, token | app })
  pollMs,                           // default 60_000, minimum 15_000
  initial,                          // a rules document to start from
  fetch,
}): { ready, isEnabled(flag, key?), get(flag, key?), revision(), subscribe(fn), refresh(), close() }
```
- **`get(flag, key?)` (0.9)** answers a boolean, string, number, array or object flag with the same local evaluation (`variantValue` for a multivariate flag, `isEnabled` for a boolean one). The kind of the answer must match the kind of the flag's default; otherwise, and for a flag the rules do not mention, it answers the default (`false` when there is none). `isEnabled` reads boolean flags only: for a multivariate flag it answers the default when that is a boolean, else `false`. A 0.8 backend ignores the `multivariate` member of the rules document and keeps serving the defaults.
- **Fail-safe.** `isEnabled` and `get` never throw and never waits. If `revision()` stays undefined with a GitHub App, the usual cause is that the App is not installed on the repository (`GET /repos/{repository}/installation` answers 404, and the SDK never logs), or that `appId` or the key is wrong. It uses the last good rules; with none, `defaults`; a flag the rules do not mention answers its default. A body that is not a valid rules document for this project and environment is ignored. `ready` resolves after the first attempt, successful or not; `refresh()` never rejects.
- **Polling.** Conditional GETs (`If-None-Match` with the last ETag); a 304 changes nothing and, on GitHub, does not count against the rate limit. After a failure the wait grows exponentially from `pollMs` up to 5 minutes with jitter, and returns to `pollMs` after a success. `retry-after`, `x-ratelimit-reset` (when the budget is spent) and `x-poll-interval` are honoured; a 403 or 429 without them waits a minute. `subscribe` callbacks run when the rules change, not on a 304. `close()` stops the timer and aborts the request in flight. The timer does not keep a Node or Bun process alive.
- **`fromServer({ url, token })`** reads `GET <url>/v1/rules` with a server token (a string or a function). The token selects the project and environment, which must match the backend's.
- **`fromGitHub({ repository, branch?, token | app, apiUrl? })`** reads `GET /repos/{repository}/contents/{project}/{environment}.json?ref=<branch>` with `Accept: application/vnd.github.raw+json` (branch default `switch-snapshot`). `token` is a string or a function (a fine-grained token with read-only Contents on the instance repository). `app: { appId, privateKey, installationId? }` (`appId` is the numeric App ID or the Client ID, `Iv...`; both are valid as the JWT issuer) signs an RS256 JWT with WebCrypto (the PKCS#1 key GitHub issues is wrapped into PKCS#8; PKCS#8 also works), finds the installation with `GET /repos/{repository}/installation` unless `installationId` is given, creates an installation token limited to that repository with Contents read, caches it until 5 minutes before it expires, and mints a new one once after a 401. Token formats are never assumed to have a fixed length.
- **Backend App.** A separate GitHub App with repository permissions Contents (read) and Metadata (read), no webhook and no sign-in; `switch github-app --backend` prints its prefilled registration URL. The panel App is never reused, because it can write.
- The SDK sends no telemetry and never logs.
## Reusable workflows
`.github/workflows/instance-check.yml`, `instance-cleanup.yml`, `instance-deploy.yml`, `instance-publish.yml`, and `instance-toggle.yml` run only on `workflow_call`. Instances call them as `plu-nz/lib.switch/.github/workflows/<file>@vX.Y.Z` with the tag that matches their `@plunz/switch` tarball; `switch init` writes the callers. They install the instance's own dependencies (`pnpm install --frozen-lockfile`) and use the instance's own `switch` and `wrangler`. Rules: actions pinned by commit SHA, minimal `permissions`, untrusted values (`inputs`, event data, the actor) reach scripts only through `env:`, and no `environment:`. A test enforces them for these files and for the callers `switch init` emits.
- `instance-check`: `switch config get repository` (the config must exist), `switch check flags`, `switch compile`, `tsc --noEmit`, `vitest run --passWithNoTests`. No secrets.
- The generated `deploy.yml` caller runs only on `push` to `main` (no `workflow_dispatch`): the reusable `instance-publish` and `instance-deploy` do not check the ref, so a manual run from another branch would publish and deploy unreviewed changes and could leave the snapshot branch on a revision that later `main` commits do not descend from. To redeploy, re-run the last `main` run or push a commit (an empty one works).
- `instance-deploy`: input `ref` (default: the caller's commit); required secret `CLOUDFLARE_API_TOKEN` (not required for `node` or `none`, where the workflow is a no-op), passed explicitly by the caller (`secrets: inherit` is not used). Address, Worker name, and the account-ID variable name come from `switch.config.yaml`; the account ID is the repository variable of that name. It compiles with the deployed SHA as `revision`, runs `wrangler deploy --name <worker_name>`, then polls `<address>/healthz` for 120 s and writes the propagation to the job summary (the job fails when the revision is not live). The workflow has its own concurrency group `switch-deploy`; a caller must not set the same group.
- `instance-publish`: inputs `ref` (default: the caller's commit); needs `contents: write` on the calling job and nothing else. Reads `snapshot_branch` and does nothing when it is unset. Compiles `ref`, then commits the [branch layout](#branch-layout) on top of the head of the snapshot branch (an orphan branch when it does not exist yet), skips the commit when nothing changed, and never force-pushes. It refuses a revision that is not a descendant of the published one, and a branch that holds no published revision. It runs in the `switch-deploy` concurrency group with `cancel-in-progress: false`; callers must not set that group themselves.
- `instance-cleanup`: no inputs, no secrets; the caller runs it on `pull_request` with `types: [closed]` and gives the calling job `contents: write`. It runs only for that event and deletes the head branch of the closed pull request, merged or not, only when the head repository is the instance repository and the branch matches `switch/...`; it checks out nothing and runs no pull request code. A 404 or 422 answer (already deleted) counts as done. The panel deletes these branches itself when it accepts or discards a pull request; this workflow covers the ones closed or merged on GitHub (also enable the repository setting "Automatically delete head branches").
- `instance-toggle`: inputs `target` (`<project>/<flag>`, matched against the contract's project and flag patterns; `(no flags)` is rejected with a clear error) or, for older callers, `project` and `flag`: exactly one form, never both and never neither; `environment`, `enabled` (`unchanged`, `true`, or `false`), `rollout`; output `sha`. `rollout` applies to boolean flags: for a string, number or JSON flag a non-empty `rollout` fails the run with the message of `switch set` (`enabled` works on every type). It runs only on `main`, rejects an environment not listed in the config, edits with `switch set`, checks, and commits and pushes to `main` as the dispatching user (the calling job needs `contents: write`). It does not deploy: a push with `GITHUB_TOKEN` triggers no workflow and a nested relative call cannot reach this repository, so the caller runs `instance-deploy` next with `ref` set to `sha`, as the generated `toggle.yml` does.
- The generated `toggle.yml` caller has four `workflow_dispatch` inputs, all dropdowns but one: `flag` (a `choice` of every `<project>/<flag>`, sorted), `environment` (a `choice` of the environments of `switch.config.yaml`), `enabled` (`unchanged`, `true`, `false`) and `rollout` (a `number`, optional). GitHub fixes the options of a `choice` input in the file, so the file is generated and rewritten when flags change (see `workflows toggle` under CLI). With no flags the only option is `(no flags)`. GitHub documents a limit of 25 inputs per `workflow_dispatch` (we use 4) and 65,535 characters for the whole inputs payload; it documents no limit on the number of options of a `choice`, so keep the flag list to what a person can scan in a dropdown (a few hundred at most). The caller passes the rollout to `instance-toggle` as text, `format('{0}', inputs.rollout)`, and `instance-toggle` treats empty as "keep the current rollout" and accepts only integers from 0 to 100. A blank rollout arrives as an empty string, not as 0. Observed on 2026-12-13 by dispatching a throwaway workflow through the REST API (`gh workflow run`) with a `number` input that is optional and has no default: omitting the input and passing `-f rollout=` both gave `toJSON(inputs)` = `{}` and `format('{0}', inputs.rollout)` = an empty string, and `rollout=0` gave `{"rollout":"0"}`. So GitHub does not turn a blank into 0. The web form was not exercised separately.
## Packaging and versioning

- One package, `@plunz/switch`, with subpath exports `./client`, `./backend`, `./server`, `./node`, `./cloudflare`, `./worker` (deprecated alias of `./cloudflare`), `./schema/flags.schema.json`, `./schema/config.schema.json`, `./schema/rules.schema.json`, and the bin `switch`. The Python package `plunz-switch` lives in `python/` and has the same version (`0.4.0-rc.1` is `0.4.0rc1`); the Node server is also published as the image `ghcr.io/plu-nz/switch:<version>`.
- Zero runtime dependencies. `hono`, `yaml`, `ajv`, and `esbuild` are exact-pinned devDependencies bundled into the committed `dist/`. There is no install or prepare script. CI fails if `dist/` is stale.
- Consumers install the release tarball by URL: `https://github.com/plu-nz/lib.switch/releases/download/vX.Y.Z/plunz-switch-X.Y.Z.tgz` (the file `pnpm pack` makes). Git-tag installs (`github:plu-nz/lib.switch#vX.Y.Z`) keep working for 0.1.x because `dist/` is committed.
- Releases are tags `vX.Y.Z` (or `vX.Y.Z-rc.N`) on `main` whose name equals `v` plus the `package.json` version. Tags are never moved. `.github/workflows/release.yml` fails unless the tag matches and is on `main`, `pnpm verify` and `pnpm build` pass, and the build leaves the tree unchanged (a stale `dist/` fails).
- Each GitHub Release has the assets `plunz-switch-<version>.tgz`, `plunz_switch-<pyversion>-py3-none-any.whl` and `plunz_switch-<pyversion>.tar.gz`, each with a `.sha256` file, and the notes from the CHANGELOG section of that version (the release fails without one). The workflow builds the Python files once and uses those files for the hashes, the attestations and the release. The tarball, the wheel and the sdist carry a build provenance attestation (`actions/attest-build-provenance`); verify one with `gh attestation verify <file> -R plu-nz/lib.switch`.
- The release fails unless `python/pyproject.toml` has the version of `package.json` (`-rc.N` becomes `rcN`).
- The PEP 503 index `https://plu-nz.github.io/lib.switch/simple/plunz-switch/` is rebuilt by the `pages` job of `release.yml` from every release that has a wheel or sdist, so it lists all versions. Its links point to the release assets with `#sha256=` fragments. The job needs GitHub Pages enabled with the source "GitHub Actions" and fails with a message otherwise; it never changes repository settings.
- The image workflow pushes `ghcr.io/plu-nz/switch:<version>` (for example `0.8.0`) on `v*` tags, with provenance and an attestation. `latest` is given to stable tags only (`flavor: latest=auto`).
- A version with a suffix (`0.2.0-rc.1`) is published as a GitHub prerelease. `switch init` pins the tarball and the reusable workflows at the CLI's own version, suffix included.
- In 0.x a minor bump may be breaking. Changes are recorded in [../CHANGELOG.md](../CHANGELOG.md).
- The API (`/v1`) and `schemaVersion` are versioned independently of the package.
