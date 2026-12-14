# Changelog

All notable changes are recorded here. Versions follow the policy in [docs/contract.md](docs/contract.md#packaging-and-versioning): in 0.x, a minor bump may be breaking.

## 0.9.0 - 2026-12-14
**Upgrading an instance.** Pin `@v0.9.0` and the tarball as usual; nothing in an existing instance changes. **Upgrade every Node server or image before adding the first multivariate flag**: it makes the snapshot `schemaVersion` 3, which a 0.8 Node server refuses (it keeps its last good snapshot). See [docs/adopting.md](docs/adopting.md#upgrading-to-09).
### Added
- Multivariate flags: `type: string | number | json` with 2 to 20 named `variants`, `off`, and per environment `serve`, `split` (weights summing to 100) and `targets` (keys and segment references). Evaluation: disabled serves `off`, then `targets`, then `split` (no key serves `off`; variants in ascending name order), then `serve`. Limits: strings 1,000 characters, JSON 4,096 bytes, 256 KiB of variant values per project, finite numbers. Cases in `test/vectors.json` under `multivariate`, passed by the server, the TypeScript SDKs and the Python SDK.
- Snapshot `schemaVersion` 3, written only when a multivariate flag exists (an instance without them keeps version 2 byte for byte). The rules document gains an optional top-level `multivariate` member after `flags` (`schemaVersion` stays 1; 0.8 readers ignore it). `/v1/flags` values may now be strings, numbers, arrays or objects.
- Client SDK: `get(flag)` returns the flag's value typed by its default and matches the kind of the default (a different kind reads as the default). Backend SDK: `get(flag, key?)`. Python: `Client.get`, `Backend.get`, `AsyncClient.get`, `AsyncBackend.get`; `defaults` accept `bool`, `str`, `int`, `float`, `dict` and `list`. `isEnabled` and `is_enabled` read boolean flags only.
- Panel: string and number flags can be created (variants and `off`), an environment can be switched between `serve` and `split`, and targets edited; JSON values are shown read only. Pull request replay handles the new fields. `GET /panel/api/state` gains per flag `type`, `variants` and `off` and per state `serve`, `split` and `targets`; the `set` change gains `serve`, `split` and `targets`, and `create_flag` gains `flagType`, `variants` and `off`.
- `switch set --serve <variant>` and `--split <variant>:<weight>,...`. The Toggle workflow lists multivariate flags; a non-empty `rollout` on one fails with the message of `switch set`.
### Changed
- `type`, `variants` and `off` are accepted as flag keys (0.8 refused them as "reserved for a later version"). The reserved environment names are unchanged.
- The `schemaVersion` 3 rejection in 0.8 servers is the compatibility boundary: a version above the supported ones is still refused, now 4 and up.

## 0.8.0 - 2026-12-14
**Upgrading an instance.** Breaking change, the only one: the environment names `lifetime`, `expires`, `type`, `variants` and `off` are now reserved (`description` already was). Run `pnpm exec switch check flags`; if it names an environment, rename it in `environments`, in every flags file, and in `switch.config.yaml` (and re-provision its token secrets, whose names derive from it). Then pin `@v0.8.0` in every caller workflow and the tarball. Apps keep their SDKs: the snapshot format (`schemaVersion` 2), `/v1/flags`, `/v1/rules` and the Python and TypeScript SDKs are unchanged, and a flags file that uses none of the new fields compiles to a byte-identical snapshot.
### Added
- Flag lifecycle: optional `lifetime: temporary | permanent` and, for temporary flags, `expires: YYYY-MM-DD` (a real date; plain or quoted). `switch check` prints warnings (exit code stays 0) for expired flags, flags ready to remove (every environment fully on with no lists, and not permanent; a flag that is off everywhere is not reported, as it cannot be told apart from a new one), unused segments, and a count of flags with no lifetime. The date is the UTC date of the system clock. Neither field reaches the snapshot or the rules document.
- Segments: an optional top-level `segments` map per flags file (`description`, `keys`), referenced from `allow` and `deny` as a quoted `"@name"`. The compiler expands them, so the snapshot holds only keys. Errors name unknown segments, nested references, an unquoted reference, more than 500 keys after expansion, and a key in both lists through a segment.
- Panel: `GET /panel/api/state` gains per flag `lifetime`, `expires` and `findings`, per state `allowSegments` and `denySegments` (and `allow`/`deny` now count keys after expansion), and per project `segments`. The UI shows lifetime and finding badges, the filters "Expired" and "Ready to remove", the segment names (read only), and edits `lifetime` and `expires` when creating or editing a flag (`create_flag` and `describe_flag` accept them; `describe_flag` removes a field with `null`). Pull request replay carries lifecycle edits and refuses a pull request that edits `segments`. English, Portuguese and Spanish.
### Changed
- The environment names `lifetime`, `expires`, `type`, `variants` and `off` are reserved, and `type`, `variants` and `off` are errors as flag keys ("reserved for a later version"): they are kept for multivariate flags, so adding them later is not a second breaking change. The panel's "Edit description" menu item is now "Edit flag".

## 0.7.0 - 2026-12-13
**Upgrading an instance.** Pin `@v0.7.0` in every caller workflow (and `@plunz/switch` to the 0.7.0 tarball), then delete the old `.github/workflows/toggle.yml` (it has no generated marker, so `--write` leaves it alone), run `pnpm exec switch workflows toggle --write` and commit the new file. Give the panel GitHub App the Workflows (read and write) permission and accept it on the installation (details under Added); until then the panel still works but leaves the dropdowns to `switch workflows toggle --write`.
### Changed
- The panel no longer shows the change-policy badge ("Direct commit" or "Pull request") in every environment cell of the flag table and cards. The shield icon on serious environments stays, and the confirmation dialog still names the route. Cells without allow or deny chips are just the rollout and the switch, and the cells of a row keep the same height.
- The generated `toggle.yml` uses dropdowns: `flag` is a `choice` of `<project>/<flag>` and `environment` a `choice` of the configured environments; `rollout` is a `number` input. GitHub fixes `choice` options in the file, so the file is generated (first line `# switch:generated toggle-workflow`) and `switch workflows toggle --write` rewrites it. A file without that line is never touched, so a `toggle.yml` written before this release must be deleted before `--write` can generate the new one. `switch init` writes it with the same generator.
- `instance-toggle.yml` takes a `target` input (`<project>/<flag>`). `project` and `flag` still work for existing callers; give exactly one form. `rollout` stays text: empty keeps the current rollout, and only integers from 0 to 100 are accepted.
### Added
- The panel keeps the dropdowns current: `create_flag`, `delete_flag` and `create_project` also rewrite `.github/workflows/toggle.yml` in the same commit, on both the direct and the pull request routes (a multi-file commit through the git data API, with a non-forced ref update, so a `main` that moved is a conflict). Pull request accept and update allow that one generated file next to `flags/*.yaml`; update regenerates it from the replayed state, and accept requires it to equal the generated file. A file without the marker is never touched. If GitHub refuses the workflow file, the flag change is committed alone and the page says the options were not updated.
- The panel GitHub App now asks for the `workflows: write` permission (the backend App does not). **Existing Apps must add it**: GitHub, Settings, Developer settings, GitHub Apps, your Switch App, Permissions & events, Repository permissions, Workflows: Read and write, Save changes; then accept the new permission on every installation (Settings, Integrations, GitHub Apps, Configure, Accept new permissions, or the email GitHub sends the installation owner). Until then the panel degrades as described above.
- `switch workflows toggle [<root>] [--write | --check]`, and a warning from `switch check` when the generated file is out of date (never a failure).
- Note on blank rollout: the caller converts the input with `format('{0}', inputs.rollout)`, so a blank keeps the current rollout. Observed on 2026-12-13 by dispatching a throwaway workflow through the REST API (`gh workflow run`) with a `number` input that is optional and has no default: omitting the input and passing `-f rollout=` both gave `toJSON(inputs)` = `{}` and `format('{0}', inputs.rollout)` = an empty string, and `rollout=0` gave `{"rollout":"0"}`. So GitHub does not turn a blank into 0. The web form was not exercised separately. GitHub documents no limit on the number of `choice` options.

## 0.6.0 - 2026-12-13
**Upgrading an instance.** In the instance repository:
- Pin `@v0.6.0` in every caller workflow (and `@plunz/switch` to the 0.6.0 tarball).
- Rename `.github/workflows/ci.yml` to `integration.yml` and set its `name:` to `Integration`; update any required check from `CI / check` to `Integration / check`.
- Remove `workflow_dispatch:` from `deploy.yml`; it runs only on pushes to `main`.
- Add the `cleanup.yml` caller (`switch init` generates it) so `switch/` branches are deleted when their pull request closes.
- Enable "Automatically delete head branches" in the repository settings.

### Changed
- The generated `deploy.yml` no longer has `workflow_dispatch`; it runs only on pushes to `main`. A manual run could pick any branch, and the reusable workflows do not check the ref, so dispatching from a `switch/...` branch would publish and deploy unreviewed changes and could leave `switch-snapshot` on a revision that later `main` commits do not descend from (publish would then refuse them). Adopters should remove `workflow_dispatch:` from their `deploy.yml`. To redeploy, use "Re-run jobs" on the last `main` deploy or push a commit to `main` (an empty one works). `toggle.yml` is unchanged.
- The generated CI caller is now `integration.yml` with `name: Integration` (the job is still `check`). Adopters should rename `.github/workflows/ci.yml` to `integration.yml`, change its `name:` to `Integration`, and update any required status check from `CI / check` to `Integration / check`. This repository did the same: its own workflow is `integration.yml`, job `integration`.
### Added
- The panel can accept and discard its own pull requests. Each open pull request labelled `switch` has Accept and Discard buttons for people with push access, behind a confirmation that names the environments it changes and warns when production is among them. Accept merges with the user's own token (squash, then merge commit, then rebase when the repository refuses a method), so required reviews and branch protection still apply; the panel then follows the commit through Deploy and Live like a direct change, and deletes the `switch/...` branch. Discard closes the pull request and deletes the branch. New endpoints: `GET /panel/api/pulls/<number>` and `POST /panel/api/pulls/<number>/merge|close|update`, with the same request protection as `POST /panel/api/changes`. No new GitHub App permission is needed.
- Two panel pull requests opened from the same `main` (for example two new flags in a file with `flags: {}`) no longer block each other. A conflicting pull request shows a badge and an "Update with main" action, and Accept does that update first. The change is replayed on the current `main` as flag-level operations (nothing is stored in the pull request, so existing ones work) and the branch is replaced by one commit through the git data API. When `main` changed the same flag, environment, and field, or created the same flag differently, the panel refuses and names it; discard the pull request and make the change again. `GET /panel/api/state` pull requests now carry `sha` and `conflicting`.
- `instance-cleanup.yml`, a reusable workflow that deletes the `switch/...` head branch when a pull request closes (merged or not), only for same-repository branches the panel opened. `switch init` writes the caller `cleanup.yml`; existing instances add it by hand and pin it at the release that contains it. Also enable "Automatically delete head branches" in the repository settings.
- `createSwitchWorker`/`createSwitchApp` panel option `wait`, injectable for tests.
### Fixed
- `address` and `panel_address` in `switch.config.yaml` must be lowercase origins. An uppercase host used to pass `switch check`, then made the Worker fail at start with `invalid instance data: address`.
- `switch github-app` explains that the default App name (`Switch <host>`) is too long and to pass `--name`.
### Documentation
- `docs/adopting.md` covers personal accounts, the custom domain requirement (no `workers.dev`), local runs without Cloudflare, and the Free plan limit on branch protection.

## 0.5.0 - 2026-12-12

### Changed

- The panel is redesigned: a restyled and re-laid-out UI with a header, client-side search and filters, a flag table on desktop and cards on mobile, a side column with the revision and the open pull requests, a Commit/Deploy/Live status card and bottom-sheet dialogs. Styling now uses `--sw-*` tokens on the design system, in light and dark.
- The panel reads the same-origin `/healthz` to show the live revision. There are no API or contract changes.

## 0.4.2 - 2026-12-12
### Changed
- The `deploy.yml` caller that `switch init` writes now has a `check` job (`instance-check.yml`) and `publish` needs it, so a push to `main` runs the CI checks before it publishes or deploys. Existing instances add the job by hand, see Upgrading in `docs/adopting.md`.
- Docs: how to give the GitHub App key to the container image (uid 65532 must be able to read a mounted key file).

## 0.4.1 - 2026-12-12
### Added
- The Node runtime and `switch serve` authenticate to GitHub as a read-only GitHub App as well as with a token: `github.app` in `createSwitchNodeServer`, or `SWITCH_GITHUB_APP_ID` (App ID or client ID), `SWITCH_GITHUB_APP_PRIVATE_KEY` or `SWITCH_GITHUB_APP_PRIVATE_KEY_FILE`, and optionally `SWITCH_GITHUB_APP_INSTALLATION_ID`. `SWITCH_GITHUB_TOKEN` keeps working.
- `fromGitHub` (`@plunz/switch/backend`) accepts `path` (a file of the branch) and `public` (anonymous reads).
- `githubAuthFromEnv` and the `app` option in `@plunz/switch/node`.
### Changed
- The Node runtime reads the snapshot branch through the same reader as the backend SDK, so it now waits and retries with exponential backoff (up to five minutes) after a failed poll and honours GitHub rate-limit headers, instead of polling at the fixed interval. Error messages for a failed read now read `GitHub: HTTP <status> for <repo>@<branch>:<path>`.
- Docs and `switch github-app --backend` next steps: the backend App must be installed on the instance repository, `appId` may be the Client ID, the `github-app` extra needs the explicit uv index (a plain `--index-url` cannot resolve `cryptography`), and what to check when `revision()` stays undefined.

## 0.4.0 - 2026-12-12

Backends: key lists, the rules document and the snapshot branch, the TypeScript and Python backend SDKs, the Node server and image, and a package index. Against 0.3.0-rc.2 it is the 0.4.0-rc.1 content plus the fixes listed under Fixed; validated on the PLUNZ instance (ops.switch).
### Added
- `@plunz/switch/backend`: `createSwitchBackend` (synchronous `isEnabled`, `ready`, `revision`, `subscribe`, `refresh`, `close`), with `fromServer` (`/v1/rules`, server token) and `fromGitHub` (contents API on the snapshot branch; token, or a read-only App with an RS256 JWT through WebCrypto and a cached installation token). Fail-safe (last good rules, then defaults), conditional polling with exponential backoff, `retry-after`, `x-ratelimit-reset` and `x-poll-interval`. Runs on Workers, Node, Bun and Deno without Node APIs.
- `bucketSync` and `isEnabledSync` in the shared evaluation, tested against the same vectors.
- `switch github-app --backend` prints the registration URL of the read-only backend App.
- `python/`: the package `plunz-switch` (import `plunz_switch`), Python 3.11 or later, standard library only at runtime. `Backend` and `AsyncBackend` evaluate locally from `from_server` (`/v1/rules`, server token) or `from_github` (the snapshot branch through the contents API, with a token or a function, or a read-only backend App); `Client` and `AsyncClient` call `/v1/flags` with a client token. Conditional polling (60 s default, 15 s minimum), exponential backoff to 5 minutes with jitter, `Retry-After`, `X-RateLimit-Reset` and `X-Poll-Interval` honoured, a minute for a secondary limit, fail-safe defaults, and a document for another project or environment ignored. asyncio runs the blocking `urllib` calls in `asyncio.to_thread`.
- The extra `plunz-switch[github-app]` adds `cryptography` for the App JWT (RS256); the installation token is scoped to the one repository with `contents: read`, cached until 5 minutes before it expires and minted again once after a 401.
- `plunz_switch.bucket`, `is_enabled` and `evaluate`, tested against `test/vectors.json` (list cases included), and `parse_rules`.
- CI: a Python job (ruff, mypy strict and pytest on 3.11 to 3.14, `python -m build`, and a check that the version equals `package.json`).
- Key lists: `allow` and `deny` (at most 500 keys each) on a flag state. Deny wins, then allow, then the rollout; lists do not apply without a key. `/v1/flags` applies them and never reveals them. The panel shows the counts read-only and keeps the lists on every edit.
- Snapshot `schemaVersion` 2 (lists only when non-empty, sorted). Servers accept 1 and 2.
- The rules document and `schema/rules.schema.json` (exported), the branch layout, and `switch compile --branch-dir`.
- `GET /v1/rules` with server tokens (`sws_`, secrets `SWITCH_SERVER_TOKEN_<P>_<E>`): ETag and 304, `Cache-Control: private, no-cache`, no CORS. `switch token --server`, `switch provision --server <p/e>[,...]` and `--rotate-server`.
- `instance-publish.yml`: commits the branch layout to `snapshot_branch` on top of its head, never force-pushes, skips unchanged snapshots, refuses non-descendant revisions. Init caller templates: deploy publishes then deploys; toggle toggles, publishes, then deploys.
- Config: optional `snapshot_branch` (`switch init` writes `switch-snapshot`), and `runtime: cloudflare|node|none` (`switch init --runtime`); the Cloudflare settings are required only for `cloudflare`. For `node` and `none`, `instance-deploy` is a no-op and the panel is unavailable.
- The Node runtime, `@plunz/switch/node`: `createSwitchNodeServer` on `@hono/node-server`, with secrets from `process.env`, an optional panel, and a snapshot read from a file or the GitHub snapshot branch. The branch is polled with ETag, a change goes live without a redeploy, and the last good snapshot is kept when a fetch fails.
- `switch serve (--snapshot <file> | --github <owner/name>)`, with `--branch`, `--port`, `--host`, `--poll`, `--panel` and `--instance`, each also read from `SWITCH_*` environment variables.
- A `Dockerfile` (distroless Node 24 pinned by digest, non-root, linux/amd64 and linux/arm64) and `.github/workflows/image.yml`, which builds on pull requests without pushing and pushes `ghcr.io/plu-nz/switch:<version>` with attestation on tags. The release steps come with the release workflow.
- The conformance suite also runs against the Node server, with and without the panel.
- Release: the workflow also builds the Python wheel and sdist once, attaches them with `.sha256` files and attests them with the same action as the tarball, and checks that `python/pyproject.toml` has the version of `package.json` (`0.4.0rc1` for `0.4.0-rc.1`).
- A PEP 503 package index on GitHub Pages, `https://plu-nz.github.io/lib.switch/simple/plunz-switch/`, rebuilt from every release with `#sha256=` fragments (`scripts/pages-index.mjs`). The job fails with a message when Pages is not enabled; it never enables it.
- Install commands for the Python package: uv (`[[tool.uv.index]]` with `explicit = true`), Poetry (`priority = "explicit"`) and pip (the wheel URL with `--hash`); never `--extra-index-url`.
- The image: `ghcr.io/plu-nz/switch:<version>` (`0.4.0` for this release); `latest` goes to stable tags only.
### Changed
- The compiler always writes snapshot `schemaVersion` 2. `/v1/rules` is no longer a reserved 404 path.
- `/v1/flags` bodies and ETags are unchanged for a snapshot without lists (tested).
### Fixed
- `switch provision --no-github` no longer prints the "GitHub setup for the deploy workflow" hints.
### Upgrading from 0.3.0-rc.2
- Bump the tarball URL and the `@v0.4.0` pins in the callers (`switch init` writes them at the CLI's own version), and run `switch init` in a scratch directory to compare the callers: `deploy.yml` now publishes the snapshot branch before it deploys, and `toggle.yml` toggles, publishes, then deploys. The publish jobs need `contents: write`.
- Set `snapshot_branch: switch-snapshot` in `switch.config.yaml`. The first publish creates the branch as an orphan; nothing else may write to it.
- The compiled snapshot now has `schemaVersion` 2. A snapshot without key lists is otherwise identical and `/v1/flags` bodies and ETags are unchanged.
- Backends: `@plunz/switch/backend` or `plunz-switch` (index `https://plu-nz.github.io/lib.switch/simple/`), reading `/v1/rules` with a server token (`switch provision --server <project>/<env>`) or the snapshot branch with a read-only backend App (`switch github-app --backend`). See [docs/adopting.md](docs/adopting.md#backends).
- Release candidates: 0.4.0-rc.1 was the prerelease of this content.

## 0.3.0-rc.2 - 2026-12-11
Fixes the panel failing to load right after sign-in. Prerelease.
### Fixed
- The panel state call listed open pull requests through `GET /issues?labels=switch`, which GitHub allows only with the Issues permission the App does not have, so it answered 403 ("you are not allowed to do this"). It now lists `GET /pulls?state=open` and filters the label in code. No App permission was added.
- `switch <command> --help` and `-h` print the usage and exit 0 instead of failing with "unknown option".
### Changed
- `switch init` no longer derives the CODEOWNERS owner from the repository owner (a bare organization is not a valid code owner). `--owner <@user|@org/team>` is required, or asked for on a terminal.
### Tests
- The in-memory GitHub enforces the permissions of the registered App (`test/github-mock.ts`) and answers 403 for anything else, so a call that needs a permission the App lacks fails the suite.
### Upgrading from 0.3.0-rc.1
- Bump the pin; nothing else changes.

## 0.3.0-rc.1 - 2026-12-11
The panel: a web editor for the flags, served by the same Worker. Prerelease.
### Added
- `switch github-app (--org <org> | --user)`: prints a prefilled GitHub App registration URL (name, url, callback, no webhook, private, Contents and Pull requests write, Actions and Metadata read) and the next steps.
- `switch provision --panel [--client-id <id>] [--rotate-panel]`: sets `SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET` (hidden prompt or environment, never written) and a generated `SWITCH_SESSION_KEY` as Worker secrets; idempotent. `--rotate-panel` replaces them and signs everyone out.
- `docs/adopting.md`: the panel setup, policies, branch protection with CODEOWNERS, and emergency off.
- The panel server side: `createSwitchWorker(snapshot, { instance, assets })` and `createSwitchApp(snapshot, { secret, panel })` serve the single-page app, GitHub App sign-in (state and PKCE S256, AES-GCM session cookie, transparent refresh), and the panel API (`/panel/api/session`, `state`, `changes`, `deploys`) over the user's own GitHub token. See [docs/contract.md](docs/contract.md#panel).
- Changes route by policy: direct commit to `main`, or a `switch/<login>/<timestamp>` branch with a pull request labelled `switch`; `emergency_off` allows a direct turn-off; blob-SHA conflicts answer 409; branch protection answers `branch_protected` with a pull-request fallback.
- Comment-preserving create, describe, and delete of flags and creation of a project file (`src/flags/`), validated with a generated standalone Ajv validator so the Worker needs no `eval` or `new Function`.
- `switch compile` writes `.switch/instance.json` next to `--out` from `switch.config.yaml` (`--config <file>` to point elsewhere).
- Runtime secrets `SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET`, and `SWITCH_SESSION_KEY` for the panel.
- The panel single-page app (`src/panel-ui/`, SolidJS 2 + Vite + the PLUNZ design system): flag list per project and environment, change confirmation, pull request route and emergency off, delete by typing the name, create flag and project, open pull requests, a change status bar that follows the deploy, conflict reload, a read-only mode without push permission, and a pull request offer when `main` is protected. English, Portuguese and Spanish (device language, then the `plunz_locale` cookie, then the selector), light and dark theme, installable manifest and icons.
- `scripts/build-ui.mjs` builds the app into `src/server/panel/ui-assets.generated.ts`, the default panel `assets`; `pnpm check` and `pnpm build` fail or regenerate when it is stale. A test caps the assets at 150 KB gzipped (about 40 KB today).
- Tests: component and unit tests (happy-dom) and a headless Chromium test of the built Worker against the in-memory GitHub (`test/panel-browser.test.ts`, skipped when Chromium cannot start).
- Accessibility guard: `src/panel-ui/test/contrast.test.ts` checks WCAG contrast of the resolved color tokens in both themes, and the browser test runs axe-core (A/AA) on the list and the dialogs in light and dark.
### Changed
- `switch init` generates a Worker entry that passes `.switch/instance.json` to `createSwitchWorker`, which enables the panel (an instance created with 0.2 adds that import by hand), and a README and AGENTS.md that explain the panel setup. The reusable check and deploy workflows already compile `instance.json` with `switch compile` and typecheck it.
- Package version 0.3.0-rc.1; `switch init` pins tarball and workflows to `v0.3.0-rc.1`.
- The built app replaces the placeholder page as the default panel `assets`; `assets` stays injectable, and an empty map still serves no page.
- Without `panel` options the Worker is unchanged; the conformance suite now also runs with the panel enabled, and asserts that `/v1/` and `/healthz` never read or set cookies.
- The Cloudflare bundle grows from about 70 KB to about 340 KB because it bundles `yaml` and the standalone validator.

## 0.2.0 - 2026-12-11

First release of the self-hosted kit; identical to 0.2.0-rc.1 apart from the version.
### Added
- `createSwitchApp(snapshot, { secret })` (`@plunz/switch/server`): the runtime-neutral Hono app behind the HTTP API (Fetch API and WebCrypto only).
- `@plunz/switch/cloudflare`: the Cloudflare adapter `createSwitchWorker`, with responses identical to 0.1.0.
- `switch.config.yaml` and `schema/config.schema.json` (exported as `@plunz/switch/schema/config.schema.json`): `version`, `repository`, `address`, optional `panel_address`, `runtime: cloudflare` with `cloudflare.worker_name` and `cloudflare.account_id_var`, and per-environment `change` and `emergency_off`.
- `switch check <dir> [--config <file>]` validates the configuration: the given file, or `switch.config.yaml` in the parent of `<dir>` when it exists.
- The HTTP tests are now a conformance suite that every runtime adapter must pass.
- Reusable workflows `instance-check.yml`, `instance-deploy.yml`, and `instance-toggle.yml` (`workflow_call`), ported from the reference instance; address, Worker name, and account variable come from `switch.config.yaml`.
- `switch config get <key>`: prints one value of the instance configuration.
- `switch init <dir>`: scaffolds an instance (config, flags, Worker entry, wrangler, package pinning the release tarball, caller workflows, CODEOWNERS, README, AGENTS). It never overwrites files.
- `switch provision`: sets one hashed token secret per project and environment on the Worker through the Cloudflare API, idempotent, with `--rotate` and optional `gh` setup of the GitHub secret and variable.
- `switch check` cross-checks the config against the flags files: every environment used must be listed, and every listed environment must be used.
- `docs/adopting.md`: the adoption guide, with the Cloudflare token permissions.
- `release.yml`: on a `vX.Y.Z` tag it verifies, builds, packs `plunz-switch-X.Y.Z.tgz`, attests it with build provenance, and publishes a GitHub Release (prerelease for a version with a suffix) with the tarball, its SHA-256, and the changelog section.
### Fixed
- `instance-deploy.yml` and `instance-toggle.yml` fail when `switch config get` fails or returns an empty value, instead of continuing with an empty address or Worker name.
### Changed
- **Breaking:** `createSwitchClient` requires `url`; the `https://switch.plu.nz` default (`API_ORIGIN`, `DEFAULT_URL`) is removed. A missing `url` throws a `TypeError`.
- `/`, `/panel/`, and `/v1/rules` are documented as reserved; they still answer 404.
### Deprecated
- `@plunz/switch/worker` is an alias of `@plunz/switch/cloudflare` kept through 0.x; import `@plunz/switch/cloudflare` instead.

## 0.1.0 - 2026-12-07

### Added

- Shared contract: names, YAML format, JSON Schema, snapshot format, HTTP API, token scheme, SDK interface, and rollout/ETag helpers with test vectors. Each flag state is `{ enabled, rollout }`.
- SDK `createSwitchClient` with mandatory local defaults, caching, polling, and subscriptions:
  - The cache is stored per url and token (`plunz_switch_cache:<fingerprint>`) and keeps every boolean flag the server returns, so a flag added to `defaults` later resolves after a 304.
  - A 401 reverts to defaults, drops that cache entry, and retries at the maximum backoff (about 5 minutes, with jitter).
  - The rollout key (`string`, or a synchronous or asynchronous function) is resolved before every request; an error, a 5 second timeout, or an invalid value sends no key for that request.
  - Backoff has plus or minus 20% jitter; requests omit credentials and the referrer; bodies of non-200 responses are cancelled; `get` ignores inherited property names.
- Compiler and `switch` CLI: `check`, `compile`, `token`, `set --enabled/--rollout` (comment-preserving edits).
  - YAML anchors, aliases, and `*.yml` files are rejected.
  - Invalid `--revision`, `--project`, `--env`, or `--flag` values are usage errors (exit 2).
- Worker factory `createSwitchWorker` implementing the HTTP API and token scheme:
  - `parseSnapshot` validates the snapshot at runtime, including `revision` (40-hex commit or `local`).
  - Secrets are trimmed and lowercased and count as missing unless they are 64 hex characters; a token hash that matches more than one pair gets 401.
- CI runs the checks and the tests (`pnpm verify`); the built CLI is committed as an executable file.
