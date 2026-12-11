# Plan: 0.2, the kit

Status: draft for review. Source decision: `decisions/2026-12-11-switch-gitops-kit.md` in `plu-nz/.github` (accepted 2026-12-11). This plan covers phase 1 of that decision only. The panel (0.3) and backends (0.4) are out of scope, but 0.2 reserves what they need so they add without breaking changes.

## Goal

Another organization can start its own Switch instance on Cloudflare Workers from a released `lib.switch`, without copying PLUNZ's repository, and PLUNZ's `ops.switch` runs on that same kit with the propagation targets still met.

## Starting point (v0.1.0)

- `src/worker/index.ts`: `createSwitchWorker(snapshot)` builds a Hono app and reads token hashes from the Cloudflare `env` bindings. The Hono app and the Cloudflare binding are not separated.
- `src/contract.ts`: `API_ORIGIN` and `DEFAULT_URL` are `https://switch.plu.nz`; the SDK uses it when `url` is omitted.
- CLI: `check`, `compile`, `token`, `set`. No configuration file.
- Instance workflows (`ci.yml`, `deploy.yml`, `toggle.yml`) live only in `plu-nz/ops.switch`. `deploy.yml` hardcodes `https://switch.plu.nz/healthz`.
- Releases are Git tags; consumers install `github:plu-nz/lib.switch#vX.Y.Z`. `dist/` is committed.

## Workstreams

Each workstream is one pull request to `lib.switch`, in this order. D is a pull request to `ops.switch` after the 0.2.0 release.

### A. Runtime-neutral server and configuration

1. **Server app.** Move the HTTP logic to `src/server/` as `createSwitchApp(snapshot, { secret })`, returning a Hono app. `secret(name)` returns the token hash for `SWITCH_TOKEN_<PROJECT>_<ENV>`, or `undefined`. No runtime APIs in `src/server/`: WebCrypto and the Fetch API only.
2. **Cloudflare adapter.** `src/runtimes/cloudflare/` exports `createSwitchWorker(snapshot)`, which wires `secret` to the Worker `env`. Behaviour and responses stay byte-identical to 0.1.0.
3. **Exports.** Add `./server` and `./cloudflare`. Keep `./worker` as an alias of `./cloudflare` through 0.x, marked deprecated in the changelog.
4. **Reserved paths.** `/panel/` and `/` stay `404` in 0.2, documented as reserved for the panel (0.3). `/v1/rules` is reserved for 0.4.
5. **Conformance suite.** Turn `test/worker.test.ts` into a suite that takes an adapter factory and runs against every adapter (only Cloudflare in 0.2; Node joins in 0.4).
6. **SDK origin.** Remove the PLUNZ default: `url` becomes required in `createSwitchClient` (a breaking change, allowed in 0.x). `API_ORIGIN` leaves the contract.
7. **`switch.config.yaml`.** A JSON Schema (`schema/config.schema.json`) and a loader in the compiler. Fields in 0.2:
   - `version: 1`
   - `repository`: `owner/name` of the instance repository.
   - `address`: the public origin (one address for flag API and panel). An optional `panel_address` is accepted by the schema for the split setup but unused until 0.3.
   - `runtime`: `cloudflare` (the only accepted value in 0.2) and its settings: `worker_name`, and `account_id_var` naming the GitHub variable that holds the account ID.
   - `environments`: per environment, `change: direct | pull_request` and `emergency_off: true | false`. Validated now, enforced by the panel in 0.3.
   - `switch check` validates the config when present; `switch compile` reads nothing else from it.

**Acceptance:** `pnpm verify && pnpm build` pass with a fresh `dist/`; the conformance suite passes on the Cloudflare adapter with the existing 0.1.0 expectations unchanged; `docs/contract.md`, `src/contract.ts`, and tests agree on the config schema, reserved paths, and required `url`.

### B. Reusable workflows and `switch init`

1. **Reusable workflows** in `.github/workflows/`, called by instances with a pinned tag:
   - `instance-check.yml`: install, `switch check`, `switch compile`, typecheck, tests.
   - `instance-deploy.yml`: compile with the deployed SHA as `revision`, `wrangler deploy`, then poll `<address>/healthz` until the revision is live (120 s), and report propagation in the job summary. Address and Worker name come from `switch.config.yaml`.
   - `instance-toggle.yml`: the current `toggle.yml` logic (commit as the dispatching user, push to `main`, then call deploy), reading environments from the config.
   - Same rules as `ops.switch` today: actions pinned by SHA, minimal `permissions`, untrusted values through `env:` only, and a test that enforces it (port `ops.switch`'s `test/workflows.test.ts`).
2. **`switch init <dir>`** scaffolds an instance for the Cloudflare runtime, from templates bundled in the CLI:
   - `switch.config.yaml`, `flags/example.yaml`, `src/index.ts` (two lines), `wrangler.jsonc` (custom domain, `workers_dev: false`, `preview_urls: false`, observability off), `package.json` pinning the engine release tarball, thin `ci.yml`, `deploy.yml`, `toggle.yml` callers, `CODEOWNERS`, `README.md`, `AGENTS.md`.
   - Interactive prompts with flags for every answer (`--repository`, `--address`, `--worker-name`, `--project`, `--environments`), so it also runs non-interactively.
   - Refuses to overwrite existing files.
3. **`switch provision`** creates the Cloudflare side through the Cloudflare API, with an API token passed through the `CLOUDFLARE_API_TOKEN` environment variable for that run and never written to disk:
   - Checks that the address's zone is in the account.
   - Generates one token per project and environment, sets each hash as a Worker secret, and prints the raw tokens once.
   - Prints the GitHub repository secret and variable the deploy workflow needs (`CLOUDFLARE_API_TOKEN`, the account ID variable). Setting them with `gh` when available is optional (see open questions).
   - The first `wrangler deploy` creates the Worker and its custom domain; `provision` runs it, or tells the user to push to `main`.
   - Idempotent: a second run changes nothing unless `--rotate <project>/<env>` is passed.
   - Uses Node's `fetch`; no new runtime dependencies.

**Acceptance:** `switch init` output passes `instance-check.yml` locally and in a throwaway repository; `switch provision` is covered by tests against a mocked Cloudflare API (no live calls in CI); an end-to-end run on a test zone is recorded in the pull request.

### C. Releases with attestations

1. A `release.yml` workflow on tags `vX.Y.Z`: verify, build, `pnpm pack`, attest the tarball with `actions/attest-build-provenance`, and publish a GitHub Release with `plunz-switch-X.Y.Z.tgz`.
2. Fail the release if the tag does not match `package.json`, or if `dist/` is stale.
3. `docs/adopting.md`: install by tarball URL, verify with `gh attestation verify`, start with `switch init` and `switch provision`, change flags, rotate tokens, and upgrade the engine.
4. `dist/` stays committed in 0.2 so Git-tag installs of 0.1.x keep working; dropping it is revisited after 0.2.

**Acceptance:** a release candidate tag on a fork or a `v0.2.0-rc.1` tag produces an attested tarball that installs by URL in a clean directory, and `gh attestation verify` succeeds.

### D. Migrate `ops.switch` (after 0.2.0)

1. Add `switch.config.yaml` (address `https://switch.plu.nz`, `dev` direct, `prod` pull request with `emergency_off`).
2. Pin `@plunz/switch` to the 0.2.0 release tarball; switch the entry to `@plunz/switch/cloudflare`.
3. Replace `ci.yml`, `deploy.yml`, and `toggle.yml` with thin callers of the reusable workflows.
4. Re-measure with at least five `opening_csv` toggles in `dev`: commit to live median under 60 s and p95 under 120 s, as in the pilot.
5. Stock's client gains an explicit `url` when it upgrades to 0.2 (a separate change in `mono.stock`).

**Acceptance:** deploys and toggles work from the reusable workflows, `/healthz` reports each new revision, and the measurements meet the targets.

## Order and delivery

A → B → C → release `v0.2.0` → D. One executor runs the workstreams in order in the Lab (`/workspace/lib.switch`, then `/workspace/ops.switch`, starting from `origin/main`: the Lab checkout of `ops.switch` is on an old `feat/instance` branch). Each pull request runs the repository's completion checks: `pnpm install --frozen-lockfile && pnpm check && pnpm test && pnpm build`, with a clean `dist/`.

## Out of scope for 0.2

The panel and GitHub App, the Node runtime and container image, the snapshot branch, the server SDK and `/v1/rules`, the Python SDK and package index, key lists, OpenFeature.

## Open questions

1. **GitHub settings in `provision`.** Recommendation: when `gh` is installed and authenticated, offer to set the repository secret and variable; otherwise print the commands.
2. **Cloudflare API token for CI.** `provision` cannot safely mint the deploy token without a token that can create tokens. Recommendation: document the exact permissions (Workers Scripts edit, Workers Routes edit, Zone read for the address's zone) and have the user create it in the dashboard.
3. **Required `url`.** Recommendation: make it required (above). The alternative is to keep `https://switch.plu.nz` as a default, which would silently point adopters at PLUNZ's instance.
