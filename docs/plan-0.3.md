# Plan: 0.3, the panel

Status: approved for execution. Source decision: `decisions/2026-12-11-switch-gitops-kit.md` in `plu-nz/.github` (phase 2). Builds on 0.2 (`docs/plan-0.2.md`).

## Goal

People with access to an instance repository sign in with GitHub at the instance address and create, edit, and delete flags from a phone or a desktop. Every change is a commit or a pull request on the instance repository, authored by the person who made it, and the panel shows when it is live.

## Settled design

### One app, one address

- `createSwitchApp(snapshot, { secret, panel })` serves the flag API as today and, when `panel` is given, the panel:
  - `GET /` and `GET /panel/assets/*`: the single-page app. Unknown paths outside `/v1/`, `/healthz`, and `/panel/` keep returning the JSON `404`.
  - `/panel/auth/*`: sign-in, callback, sign-out.
  - `/panel/api/*`: the panel's JSON API.
- Without `panel`, `/` stays `404`, so 0.2 instances keep their behaviour until they configure the panel.
- The flag API contract does not change. A conformance test asserts that no `/v1/` or `/healthz` response reads or sets cookies.

### Instance data at runtime

- `switch compile` also writes `.switch/instance.json`: `repository`, `address`, and per environment `change` and `emergency_off`, taken from `switch.config.yaml`. The entry passes it: `createSwitchWorker(snapshot, { instance })`. No secrets in it.
- The panel reads flags live from the repository through the GitHub API, not from the snapshot, so it always shows `main`. The snapshot's revision is shown as the deployed revision.

### GitHub App and sign-in

- Each adopter creates a GitHub App owned by its organization, installed only on the instance repository. Repository permissions: Contents read and write, Pull requests read and write, Actions read, Metadata read. No webhooks. Callback URL `<address>/panel/auth/callback`. "Expire user authorization tokens" on.
- `switch github-app` prints a prefilled GitHub App creation URL (organization or user account) with those permissions and the callback, plus the next steps. Creating the App and generating the client secret are done by a person in the browser.
- Sign-in uses the GitHub App web flow with `state` and PKCE (S256). The `state` and verifier live in a short-lived, encrypted cookie (`SameSite=Lax`, `Path=/panel/auth/`, 10 minutes).
- The callback exchanges the code for a user access token (8 hours) and a refresh token. The panel acts only with that user token, so GitHub decides what each person can see and change.
- **Session:** an AES-GCM encrypted cookie with the tokens, their expiry, and the GitHub login; `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/panel/`. The key comes from the runtime secret `SWITCH_SESSION_KEY` (32 random bytes, base64url). Expired access tokens are refreshed transparently; a failed refresh signs the user out. No server-side storage.
- **Runtime secrets:** `SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET`, `SWITCH_SESSION_KEY`. `switch provision --panel` generates the session key and sets the three (client ID and secret entered by the person, never echoed).
- **Requests that change state:** `POST` only, with `Content-Type: application/json`, a matching `Origin`, and the custom header `X-Switch-Panel: 1`. Responses `Cache-Control: no-store`. Panel HTML gets a strict Content Security Policy (`default-src 'self'`, no inline scripts, `frame-ancestors 'none'`).

### Panel API (internal, versioned with the package, documented in the contract)

- `GET /panel/api/session`: signed-in login and avatar, or `401`.
- `GET /panel/api/state`: projects and their flags per environment from `main` (with the file blob SHAs), environment policies, the `main` commit, the deployed revision, the user's permission on the repository (read or write), and open pull requests labelled `switch`.
- `POST /panel/api/changes`: one change per request:
  - `set`: `enabled` and/or `rollout` for one flag in one environment.
  - `create_flag`: name, description, and initial states (default off everywhere).
  - `describe_flag`: new description.
  - `delete_flag`: only when the flag is off in every environment.
  - `create_project`: new `flags/<project>.yaml` with the config's environments. Always a pull request.
  Each request carries the blob SHA it was based on; a mismatch returns `409` and the panel reloads.
- **Route by policy:** `direct` commits to `main` through the contents API. `pull_request` creates a branch `switch/<login>/<timestamp>`, commits, and opens a pull request labelled `switch`. `emergency_off` allows a direct commit that only turns a flag off in a `pull_request` environment. When branch protection rejects a direct commit, the panel offers the pull request path.
- **Commit messages** follow `toggle.yml`: `flags: set stock/dev/opening_csv enabled=false`, and similar for other changes.
- `GET /panel/api/deploys?sha=<commit>`: the deploy workflow run for that commit, and whether `/healthz` reports it. The panel polls it after a change until live or failed.
- **Editing:** comment-preserving edits extend `src/compiler/set.ts` to create, describe, and delete flags and to create files. Validation runs before every commit with the same rules as `switch check`.

### Validation in the Worker

Ajv compiles code with `new Function`, which Workers forbid. The build generates a standalone validator from `flags.schema.json` (Ajv standalone code) used by the panel; the CLI keeps runtime Ajv. A test asserts both accept and reject the same fixtures. The `yaml` package is bundled into the panel server code.

### Frontend

- SolidJS + TypeScript + Vite, built by the package build into `dist/panel/` and embedded into the server bundle as a module of assets, so every runtime serves it without static-asset configuration. Budget: under 150 KB gzipped total.
- Uses `@plunz/storybook` (Tinta tokens, `Theme`, `Button`, `TextField`, `Card`) pinned by commit as a devDependency and bundled. Requires a license on `lib.storybook` compatible with MIT before release (see open items).
- Mobile first. Views: sign-in; flag list per project with an environment switcher, each flag with a toggle and rollout control; flag detail with description and per-environment states; create flag; create project; pending pull requests; a change status bar (committing, deploying, live, failed) with links to the commit, pull request, and run.
- Confirmation before every change, naming the environment; production-like environments (`pull_request` policy) get an extra warning. Delete requires typing the flag name.
- Localized in English (default), Portuguese, and Spanish: device language first, then the `plunz_locale` cookie when present, with an accessible selector remembered in `localStorage`. Strings in one catalog per language.
- Installable: web app manifest and icons; no offline mode.
- Accessible: keyboard navigation, labels, visible focus, `prefers-reduced-motion`.

### Templates and instance changes

- `switch init` adds the panel: the entry passes `instance`, `wrangler.jsonc` is unchanged, the README explains `switch github-app` and `switch provision --panel`.
- Reusable `instance-check.yml` and `instance-deploy.yml` compile `.switch/instance.json` as part of `switch compile`.

## Workstreams

Each is one pull request to `lib.switch`, in order. H is a pull request to `ops.switch` after release.

- **E. Server side.** `instance.json` in the compiler, `panel` option, auth and session, GitHub client (injectable `fetch`), change engine and policies, deploy status, standalone validator, conformance additions. Tests use a mocked GitHub API.
- **F. Frontend.** The SolidJS app, i18n, embedding into the server bundle, component tests, and a headless browser smoke test against the server with the mocked GitHub API (sign-in through a fake OAuth endpoint, toggle, create, delete, pull request path, conflict).
- **G. CLI, templates, docs, release.** `switch github-app`, `switch provision --panel`, `switch init` and reusable workflow updates, contract and `docs/adopting.md`, changelog, `0.3.0-rc.1` then `0.3.0`.
- **H. PLUNZ instance.** Create the GitHub App for `plu-nz` (a person in the browser), set the three secrets, upgrade `ops.switch` to 0.3.0, and check sign-in, a `dev` toggle, and a `prod` pull request on `https://switch.plu.nz/`.

## Acceptance

- `pnpm install --frozen-lockfile && pnpm check && pnpm test && pnpm build` pass with a fresh `dist/`.
- The flag API conformance suite is unchanged and passes with and without the panel.
- Mocked end-to-end: sign in, toggle in a `direct` environment (commit on `main` authored by the user), change in a `pull_request` environment (branch and labelled pull request), `emergency_off`, a `409` conflict, deletion blocked while on, and sign-out.
- The panel bundle stays under budget and loads in a mobile viewport in all three languages.
- On `switch.plu.nz`: sign-in works, a `dev` toggle from the panel goes live within the pilot targets, and a `prod` change opens a pull request.

## Out of scope

Key lists and targeting, the server SDK, the Python SDK, the Node runtime, editing `switch.config.yaml` from the panel, and adding environments from the panel (a pull request by hand for now).

## Open items

1. `lib.storybook` has no license. Bundling it into the MIT `lib.switch` needs a compatible license there (recommendation: MIT, the same owner). Until then F can build with it, but G does not release.
2. Creating the PLUNZ GitHub App and its client secret needs a person in the browser (H).
