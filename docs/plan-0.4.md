# Plan: 0.4, backends

Status: approved under the kit decision (`decisions/2026-12-11-switch-gitops-kit.md` in the PLUNZ context repository, phase 3). This plan settles the design left open there.

## Goal

Backends evaluate flags locally, in TypeScript and Python, without a network call per request. Rules reach them from the instance repository's snapshot branch (default) or from the flag server's `/v1/rules`. Flags gain allow and deny lists of keys. The flag server and the panel also run on Node, as a library and as a container image. Python installs from a package index on GitHub Pages.

## Settled design

### Key lists

- A state may hold `allow` and `deny`: arrays of rollout keys, unique, at most 500 each, and no key in both. Keys follow the rollout key rule. A key containing `@` is rejected, because the documentation requires hashes or opaque IDs and never personal data.
- Evaluation, in order:
  1. A disabled flag is false.
  2. A key in `deny` is false.
  3. A key in `allow` is true.
  4. Otherwise the rollout rule applies, as today.
  
  Without a key, the lists do not apply. `/v1/flags` applies the lists too and never reveals them.
- The snapshot moves to `schemaVersion` 2. `allow` and `deny` are written only when non-empty, sorted. `parseSnapshot` accepts 1 and 2.
- The panel shows how many keys each list holds, read-only, and keeps the lists intact when it edits a state. Editing lists stays in YAML for now.
- Shared test vectors gain list cases. Every SDK and the server must pass them.

### Rules document

The format backends read, versioned on its own:

```json
{"schemaVersion":1,"revision":"<sha>","project":"stock","environment":"dev","flags":{"opening_csv":{"enabled":true,"rollout":100}}}
```

- It is compact JSON with sorted keys.
- Lists appear only when non-empty, and descriptions are dropped.
- It is defined in the contract, with a JSON Schema at `schema/rules.schema.json`.

### Snapshot branch

- `switch compile --out <file> --branch-dir <dir>` also writes the branch layout:
  - `snapshot.json`, the whole snapshot;
  - `instance.json`;
  - `<project>/<env>.json`, one rules document per project and environment.
- A new reusable workflow, `instance-publish.yml`, commits that layout to `snapshot_branch` on top of the branch's current head, with message `snapshot <sha>`.
  - It skips the commit when nothing changed, and it never force-pushes.
  - Before publishing, it checks that the commit being published descends from the revision already on the branch, so a rerun of an old run cannot roll the branch back.
  - It shares the `switch-deploy` concurrency group with the deploy.
- Callers run it before the deploy job: `deploy.yml` runs publish then deploy, and `toggle.yml` runs toggle, then publish, then deploy.
- `switch.config.yaml` gains an optional `snapshot_branch` field, a branch name; absent means no publishing. `switch init` writes `snapshot_branch: switch-snapshot`.

### Runtimes in the config

- `runtime` accepts `cloudflare`, `node`, or `none`. Only `cloudflare` needs the `cloudflare` block.
- `node`: the adopter runs the image or the library; `instance-deploy` does nothing for it.
- `none`: backends only, so there is no flag server. The panel is not available with `none`, because it needs a server.

### Rules endpoint and server tokens

- `GET /v1/rules` returns the rules document for the project and environment of a **server token**, `^sws_[A-Za-z0-9_-]{43}$`.
  - The secret is `SWITCH_SERVER_TOKEN_<PROJECT>_<ENV>` and holds the hash; lookup works like the client tokens.
  - A client token there gets 401, and a server token on `/v1/flags` gets 401.
- It uses ETags and 304 like `/v1/flags`, with `Cache-Control: private, no-cache` and no CORS headers, since it is for backends only. Reserved-path handling of `/v1/rules` ends.
- CLI:
  - `switch token <project> <env> --server` makes server tokens;
  - `switch provision --server <project/env>[,...]` sets their secrets and prints the tokens once.
  - Server tokens are opt-in, because most backends use the GitHub source.

### Server SDK, TypeScript (`@plunz/switch/backend`)

```ts
createSwitchBackend<D extends Record<string, boolean>>(opts: {
  project: string; environment: string; defaults: D;
  source: GitHubSource | ServerSource;   // fromGitHub({...}) or fromServer({ url, token })
  pollMs?: number;                       // default 60_000, minimum 15_000
  initial?: unknown;                     // a rules document to start from (bundled file, cold start)
  fetch?: typeof fetch;
}): { ready: Promise<void>; isEnabled<K extends keyof D>(flag: K, key?: string): boolean;
      revision(): string | undefined; subscribe(fn: () => void): () => void; refresh(): Promise<void>; close(): void }
```

- `isEnabled` is synchronous and local. It uses the shared evaluation in `src/rollout.ts`, with the pure SHA-256 the client already ships, so it runs on Node, Bun, Deno, and Workers.
- Failure handling is fail-safe:
  - it keeps the last good rules;
  - with none, it answers from `defaults`;
  - a flag missing from the rules falls back to its default;
  - a rules document that fails validation is ignored.
- Polling uses conditional GETs, which cost no rate limit when the answer is 304, and backs off exponentially up to 5 minutes with jitter. It honours `retry-after`, `x-ratelimit-reset` and `x-poll-interval`.
- **GitHub source:**
  - Reads `GET /repos/{repository}/contents/{project}/{env}.json?ref=<branch>` with `Accept: application/vnd.github.raw+json`.
  - Auth is either `token` (a string or a function, e.g. a fine-grained token with read-only Contents on the instance repository) or `app: { appId, privateKey, installationId? }`.
  - App auth signs an RS256 JWT with WebCrypto (PKCS#1 keys from GitHub are wrapped into PKCS#8). It finds the installation with `GET /repos/{repository}/installation` and caches the installation token until 5 minutes before it expires.
  - Token formats are not assumed to have a fixed length.
- **Server source:** `GET <url>/v1/rules` with a server token.
- **Backend App.** A separate, read-only GitHub App: Contents read and Metadata read, no webhook, no user sign-in. `switch github-app --backend` prints its prefilled URL. The panel App is never reused, because it can write.

### Python package (`python/`, `plunz-switch`, import `plunz_switch`)

- **Python versions:** 3.11 and later; 3.10 reached end of life in October 2026.
- **Runtime dependencies:** the standard library only.
- **The `github-app` extra:** `plunz-switch[github-app]` adds `cryptography` for App auth. The standard library cannot sign RS256 safely. Without the extra, the GitHub source takes a `token`, a string or a callable.
- **Modes:** the same two sources and options as TypeScript.
  - `Backend` (threaded; a daemon thread polls) and `AsyncBackend` (asyncio; a task polls, and HTTP runs through `asyncio.to_thread` over `urllib`).
  - Client mode: `Client` and `AsyncClient` call `/v1/flags` with a client token and return booleans.
  - `is_enabled(flag, key=None)` is synchronous in all of them.
- **Evaluation:** `plunz_switch.evaluate` and `bucket`, which pass `test/vectors.json` directly.
- **Typing:** typed (`py.typed`), with mypy strict and ruff in CI. Tests use pytest against the vectors, a fake GitHub, and a fake flag server, both in-process.
- **Build:** hatchling at build time only. The version must equal `package.json` (CI check).
- **Distribution:**
  - The release builds the wheel and the sdist, attests both, and attaches them to the GitHub Release.
  - Then it regenerates a PEP 503 simple index (`simple/index.html` and `simple/plunz-switch/index.html`, with every release's files, `#sha256=` hashes, and `data-requires-python`) and deploys it to GitHub Pages: `https://plu-nz.github.io/lib.switch/simple/`.
- **Adopter documentation:**
  - With uv and Poetry, declare the index as explicit and pin `plunz-switch` to it.
  - With pip, reference the wheel URL with `--hash`.
  - Never use `--extra-index-url`.

### Node runtime (`@plunz/switch/node`) and image

- `createSwitchNodeServer({ snapshot | source, instance?, assets?, env? })` serves the same app through `@hono/node-server` (bundled), reading secrets from `process.env`.
  - `source: fromGitHub(...)` polls `snapshot.json` and `instance.json` on the snapshot branch, so a change goes live without a redeploy.
  - The flag API and the panel behave as on Cloudflare: the conformance suite runs against this adapter.
- `switch serve [--port 8787] [--snapshot <file> | --github]` runs it from the CLI.
- **Image:** `ghcr.io/plu-nz/switch:<version>`, on a Node 24 distroless base pinned by digest, running `switch serve`, as a non-root user, with configuration from the environment.
  - Built for linux/amd64 and arm64.
  - Pushed by the release workflow and attested, and public on GHCR.

### Instance template

`switch init` gains:
- `--runtime cloudflare|node|none` (default `cloudflare`);
- the `snapshot_branch` field;
- the `instance-publish` caller;
- README sections for backends: the backend App, tokens, and examples in TypeScript and Python.

## Workstreams

I is first and settles the contract. J, K and L then run in parallel, each in its own Lab worktree. M follows them, and N follows the release.

- **I. Contract and core.**
  - Key lists (schema, compiler, snapshot v2, evaluation, vectors, panel display and preservation).
  - The rules document and schema, `--branch-dir`, and `instance-publish.yml`.
  - `/v1/rules` and server tokens (CLI and provision), and `runtime: node|none`.
  - Conformance additions and contract updates.
- **J. TypeScript backend SDK.** `./backend`, the GitHub and server sources, App auth, and `switch github-app --backend`.
- **K. Python package.** The evaluation, the client and backend modes in sync and asyncio, the sources, App auth behind the extra, tests, packaging, and a Python CI job on 3.11 to 3.14.
- **L. Node runtime and image.** `./node`, `switch serve`, the GitHub snapshot source, conformance against Node, and the Dockerfile with an image smoke test in CI.
- **M. Release and docs.**
  - `release.yml` builds and attests the Python files and the image, and deploys the Pages index.
  - `docs/adopting.md` for backends and Python, the CHANGELOG, and `0.4.0-rc.1`, then `0.4.0`.
- **N. PLUNZ instance.**
  - Upgrade `ops.switch` with `snapshot_branch: switch-snapshot` and the publish caller.
  - Create the read-only backend App; this needs a person in the browser.
  - Measure branch propagation: from the commit on `main` to the SDK seeing the change.
  - Run a sample backend in TypeScript and in Python against it.

## Acceptance

- `pnpm check`, `pnpm test` and `pnpm build` pass with a fresh `dist/`.
- The Python job (ruff, mypy, pytest on 3.11 to 3.14) passes, and `python -m build` succeeds.
- Every evaluator, whether server, TypeScript backend or Python, passes the same vectors, including the list cases.
- The conformance suite passes on Cloudflare and on Node, with and without the panel.
- A snapshot without lists still compiles to the same flags. `/v1/flags` responses are byte-identical for instances without lists.
- The release has the tarball, the wheel, the sdist, and the image, each attested.
- `uv add plunz-switch` with the explicit index, `poetry add`, and pip by wheel URL and hash all install in a clean environment.
- On PLUNZ:
  - A `dev` toggle reaches a backend through the snapshot branch in under 30 s median after the commit, plus the poll interval. Measured on 2026-12-12 with 0.4.0-rc.1 (two toggles of `stock/dev`, `opening_csv`): the commit on `switch-snapshot` appeared a median of about 18 s after the commit on `main` (target met). A backend on `/v1/rules` saw the change about 48 s after the commit on `main`, plus up to one poll (Worker deploy time). The GitHub-source backend was not tested live: it needs the backend App, which is pending (open item 1).
  - The Worker flow keeps its 0.2 targets.

## Out of scope

- Editing key lists in the panel.
- Attribute rules beyond key lists.
- OpenFeature providers.
- Languages other than TypeScript and Python.
- Token rotation without redeploying apps.
- Usage metrics and stale-flag reports.
- npm and PyPI.
- Runtimes other than Cloudflare and Node.

## Open items

1. The backend GitHub App for `plu-nz` needs a person in the browser (N).
2. PLUNZ has no Python backend yet. N validates the Python package with a sample script, and the first real consumer comes from an adopter.
3. Stock still runs the 0.1.0 client. Upgrading it means setting `url` explicitly in `mono.stock`. That is a separate change in that repository.
