# Adopting Switch

Switch is a GitOps feature-flag engine. You run your own instance: a private repository that holds your flags and a Cloudflare Worker that serves them. This guide takes an organization from nothing to a working instance and a client reading its flags. Command details are in [contract.md](contract.md#cli).

## Prerequisites

- Node 24 and pnpm 12.16.1.
- A GitHub repository for the instance (private is fine) and the `gh` CLI, authenticated.
- A Cloudflare account with the domain of the instance as a zone (for example `switch.example.com` under `example.com`). The address must be a lowercase `https://` origin on a domain you own: a `*.workers.dev` address is not supported, because the generated `wrangler.jsonc` routes a custom domain and `switch provision` fails when it finds no zone for the host. A personal Cloudflare account works the same as an organization one.
- Two Cloudflare API tokens (see [token permissions](#cloudflare-api-tokens)).

## Install the engine

Releases are GitHub Releases of `plu-nz/lib.switch`; there is no npm package. Each release has the tarball `plunz-switch-X.Y.Z.tgz`, its `.sha256` file, and a build provenance attestation. Download the tarball and verify it before first use:

```bash
VERSION=X.Y.Z
gh release download "v$VERSION" -R plu-nz/lib.switch -p "plunz-switch-$VERSION.tgz"
gh attestation verify "plunz-switch-$VERSION.tgz" -R plu-nz/lib.switch
```

Projects install it by URL, which is what `switch init` writes:

```bash
pnpm add -D "https://github.com/plu-nz/lib.switch/releases/download/v$VERSION/plunz-switch-$VERSION.tgz"
```

## Create the instance

```bash
pnpm dlx "https://github.com/plu-nz/lib.switch/releases/download/v$VERSION/plunz-switch-$VERSION.tgz" \
  init my-instance --repository <owner>/<name> --address https://switch.example.com --owner @you
cd my-instance
pnpm install          # creates pnpm-lock.yaml; commit it
```

A personal account works the same way: use your login as `<owner>` and `--owner @login`. The Worker name defaults to `switch` and must be unique in your Cloudflare account; pass `--worker-name` if you already have a Worker with that name. `init` asks for anything you leave out of the flags (the CODEOWNERS owner, `@user` or `@org/team`, has no default: GitHub rejects a bare organization) and never overwrites files. It writes the config, a first flags file, the Worker entry, `wrangler.jsonc`, `CODEOWNERS` (check the owner), and three small workflows that call the reusable ones in `plu-nz/lib.switch` at the same tag. Then create the repository and push:

```bash
git init -b main && git add -A && git commit -m "feat: start the Switch instance"
gh repo create <owner>/<name> --private --source . --push
```

The Integration workflow (`integration.yml`) runs `instance-check.yml` on the first push; fix anything it reports before continuing.

## Cloudflare API tokens

Switch never creates the deploy token. Create both in the Cloudflare dashboard (Manage Account, API Tokens), scoped to the one account and the one zone.

| Token | Used by | Permissions |
| --- | --- | --- |
| Provisioning, in `CLOUDFLARE_API_TOKEN` for one `switch provision` run | your terminal | Account: Workers Scripts: Edit. Zone: Zone: Read. |
| Deploy, repository secret `CLOUDFLARE_API_TOKEN` | `instance-deploy.yml` | Account: Workers Scripts: Edit. Zone: Workers Routes: Edit, DNS: Edit, Zone: Read (for the custom domain). |

One token can serve both if it has every permission above. The account ID is not secret: it goes in the repository variable named by `cloudflare.account_id_var` in `switch.config.yaml` (default `CLOUDFLARE_ACCOUNT_ID`).

## First deploy

Set the repository secret and variable, then push to `main` (the Deploy workflow runs only on pushes to `main`; it has no manual trigger, so a branch can never be published or deployed):

```bash
gh secret set CLOUDFLARE_API_TOKEN -R <owner>/<name>
gh variable set CLOUDFLARE_ACCOUNT_ID -R <owner>/<name> --body <account id>
```

The workflow compiles the flags, runs `wrangler deploy`, which creates the Worker and the custom domain, and waits until `<address>/healthz` reports the deployed commit.

**Recovering a deploy.** After a transient failure, open the last Deploy run on `main` and use "Re-run jobs" (current secrets and variables apply). If the Worker was changed outside Git, a variable or secret changed, or the `switch-snapshot` branch was lost, push a commit to `main` (`git commit --allow-empty -m "chore: redeploy"` works) or re-run the last `main` deploy. Do not run it from another branch: a deploy of unreviewed changes would also leave `switch-snapshot` on a revision later `main` commits do not descend from, and publish would then refuse them.

## Create the flag tokens

```bash
export CLOUDFLARE_API_TOKEN=<provisioning token> CLOUDFLARE_ACCOUNT_ID=<account id>
pnpm exec switch provision          # add --github to set the GitHub secret and variable with gh
```

It checks the zone, then sets one Worker secret per project and environment (only the token hash is stored) and prints the raw tokens once. Store each token in the secret store of the application that uses it. Running it again changes nothing; it only fills in tokens for projects and environments added since.

## Try it locally

You can run the instance before any Cloudflare or GitHub App setup. Generate a token (it prints the token, its hash, and the name of the secret that holds the hash), keep the hashes in the gitignored `.dev.vars`, and run the Worker with Wrangler:

```bash
pnpm exec switch token <project> <env>            # client token: swt_..., secret SWITCH_TOKEN_<PROJECT>_<ENV>
pnpm exec switch token <project> <env> --server   # server token: sws_..., secret SWITCH_SERVER_TOKEN_<PROJECT>_<ENV>
echo "SWITCH_TOKEN_<PROJECT>_<ENV>=<hash>" >> .dev.vars
pnpm dev                                          # compiles, then wrangler dev on http://localhost:8787
curl -H "Authorization: Bearer swt_..." http://localhost:8787/v1/flags
```

Each run of `switch token` makes a new token. The raw token is never stored, so keep it where you will find it; put only the hash in `.dev.vars`. Changing a flag in `flags/` takes effect after `pnpm exec switch compile flags --out .switch/snapshot.json` ; `pnpm dev` compiles before it starts, so restart it after a change. The Node server below (`switch serve --snapshot`) is another way to run it without Cloudflare.

## The panel
The Worker also serves a web app at your address (`https://<host>/`): people sign in with GitHub, flip flags, and open pull requests, as themselves. Nothing changes for the flags API. You need a GitHub App and three Worker secrets. [panel-sign-in.md](panel-sign-in.md) explains why and how sign-in works.
1. **Create the GitHub App.** Run `pnpm exec switch github-app --org <org>` (or `--user` for a personal account) in the instance repository. The App is named `Switch <host>` unless you pass `--name`, and GitHub allows 34 characters, so a long host needs `--name "My Switch"`. It prints a prefilled registration URL; open it, check the form, and register. The App needs only repository permissions Contents (write), Pull requests (write), Actions (read), Workflows (write), and Metadata (read), no webhook, and a callback URL of `<address>/panel/auth/callback`. On the App page keep "Expire user authorization tokens" on (the URL cannot set it).
2. **Client secret.** On the App page copy the Client ID and generate a client secret (shown once).
3. **Install the App** on the instance repository only ("Only select repositories"). People can only change what their own GitHub account may change there.
4. **Set the secrets.** With the Cloudflare token and account in the environment as for the first provisioning:
   ```bash
   pnpm exec switch provision --panel     # asks for the Client ID and the client secret (not echoed)
   ```
   It sets `SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET`, and a freshly generated `SWITCH_SESSION_KEY` as Worker secrets. Existing ones are skipped. `--rotate-panel` replaces all three and signs everyone out of the panel (the session key seals the cookie).
5. **Deploy** (push to `main`) so the Worker has the panel entry, then open the address and sign in. Until the secrets exist the panel answers `503 not_configured`.
`switch init` already generates the entry that enables the panel: `createSwitchWorker(snapshot, { instance })` with `.switch/instance.json`, which `switch compile` writes and the CI and deploy workflows run. An instance created with 0.2 needs these changes after the upgrade:
- `src/index.ts`: import `../.switch/instance.json` and pass `{ instance }`.
- `.github/CODEOWNERS`: add it as `switch init` writes it (`*`, `/flags/`, `/switch.config.yaml`, and `/.github/` owned by a user or team such as `@user` or `@org/team`; a bare organization is not a valid owner).
- The `switch` label: the panel creates it when it opens its first pull request and it is missing; you can also create it by hand (Issues, Labels).
- `tsconfig.json` needs `resolveJsonModule: true`, and `.gitignore` needs `.switch/` (both are in the 0.2 template).
**Policies.** Each environment in `switch.config.yaml` is `change: direct` (the panel commits to `main`) or `change: pull_request` (it opens a pull request labelled `switch` from a `switch/<login>/<time>` branch). Deleting a flag or creating a file goes through a pull request when any environment of the file requires one. Users without push permission see the panel read-only.
**Branch protection and CODEOWNERS.** On GitHub Free, a private repository cannot enforce branch protection or rulesets (they need a paid plan, or a public repository); there the `pull_request` policy relies on the panel and on CODEOWNERS only, and a user who can push can still bypass review. For `pull_request` environments, protect `main`: require a pull request and a review from code owners, and keep `.github/CODEOWNERS` as generated (`/flags/` belongs to your owner). The panel then cannot bypass review, because it acts with the user's own token; if `main` is protected and a direct commit is refused, the panel offers a pull request instead.
**Emergency off.** With `emergency_off: true` on a `pull_request` environment, turning a flag off can be committed directly to `main` (the panel offers it as a separate choice), so an incident does not wait for review. Turning on, rollout changes, and everything else still need the pull request. Protect `main` so that the direct commit is allowed for this purpose only by the people who may push.
**Pull requests.** The panel lists the open pull requests it opened (label `switch`) and people with push access can Accept or Discard them there, with their own GitHub account, so no trip to GitHub is needed. A confirmation names the environments the pull request changes and warns when production is one of them. Accept merges (squash, falling back to a merge commit and then to rebase if the repository refuses a method) and follows the commit through Deploy and Live. It never bypasses anything: if `main` requires an approval or a status check, the panel says the pull request must be approved on GitHub. Discard closes the pull request. The panel deletes the pull request's `switch/...` branch itself after either action.
**Two pull requests at once.** Pull requests opened from the same `main` often edit the same lines (for example two new flags added to `flags: {}`), so GitHub marks the second one as conflicting. In the panel it shows "Conflicts with main" and an "Update with main" action, and Accept does the update first. The panel replays the flag changes on the current `main` instead of merging text, so changes to different flags always combine. If `main` changed the same flag in the same environment and field, the panel refuses and names it: discard the pull request and make the change again.
**Toggle workflow options.** The panel also keeps the dropdowns of `.github/workflows/toggle.yml` current: when it creates or deletes a flag or a project, it rewrites that file in the same commit (or the same pull request), only when it still carries the generated marker on its first line. Writing a workflow file needs the **Workflows (write)** repository permission, which the App registered by `switch github-app` now asks for. An App registered before this release lacks it, and the panel keeps working without it: it commits the flags change alone and shows "The flag was saved, but the toggle workflow options were not updated". To add the permission, as the owner of the App: open GitHub, Settings, Developer settings, GitHub Apps, your Switch App (for an organization: the organization's Settings, Developer settings, GitHub Apps), then Permissions & events, Repository permissions, Workflows, choose Read and write, and Save changes. Then accept the new permission on every installation: GitHub emails the installation owner, or open Settings, Integrations, GitHub Apps, Configure, and choose Accept new permissions on the repository's organization or account. Until accepted, the panel degrades as above; `pnpm exec switch workflows toggle --write` brings the file up to date by hand.
**Branch cleanup.** Turn on "Automatically delete head branches" in the repository settings (General, Pull Requests), and keep the generated `.github/workflows/cleanup.yml` (it calls `instance-cleanup.yml`). Together they delete the `switch/...` branch of a pull request closed or merged on GitHub; the workflow only touches branches that start with `switch/` and live in the repository itself, and it checks out no code. Instances created before this release add the caller by hand: copy it from `switch init` output (or a scratch `switch init`) and pin it to the same tag as the other callers.
## Use the SDK

```ts
import { createSwitchClient } from "@plunz/switch/client";

const flags = createSwitchClient({
  url: "https://switch.example.com", // required: your address
  token: "swt_...",                  // the token of this project and environment
  defaults: { new_checkout: false }, // used offline and until the first response
});
await flags.ready;
if (flags.get("new_checkout")) { /* ... */ }
```

Without `token` the client returns the defaults and never calls the network. Flags control UI only, never authorization.

## Backends

Servers read the flags from their own process instead of calling the Worker per request. `@plunz/switch/backend` keeps a local copy of one project and environment and answers `isEnabled` synchronously. If the source is down it keeps the last rules, then the defaults.

```ts
import { createSwitchBackend, fromGitHub } from "@plunz/switch/backend";

const flags = createSwitchBackend({
  project: "stock",
  environment: "prod",
  defaults: { opening_csv: false },
  source: fromGitHub({ repository: "plu-nz/ops.switch", app: { appId, privateKey, installationId } }),
});
await flags.ready;
if (flags.isEnabled("opening_csv", user.id)) { /* ... */ }
```

Two sources:
- **GitHub** (`fromGitHub`) reads the snapshot branch (`snapshot_branch`, published by `instance-publish.yml`). Give it a fine-grained token with read-only Contents on the instance repository (`token`), or a read-only backend App (`app`). Register the App with `pnpm exec switch github-app --org <org> --backend`: Contents (read) and Metadata (read) only, no webhook. Keep the private key as a secret of the backend and install the App on the instance repository only (required: without an installation the backend serves its defaults). `appId` is the App ID or the Client ID, and `installationId` is optional. If `revision()` never becomes defined, check the installation first. The installation must be limited to the instance repository ("Only select repositories"); it then holds Contents (read) and Metadata (read) only. Measured on a dev toggle with a 15 s poll (median of three): the main commit lands about 19 s after the dispatch, the `switch-snapshot` commit about 43 s, and the backend serves it about 56 s. Refreshes use `If-None-Match`, so an unchanged snapshot answers 304 and does not use the rate limit.
- **Server** (`fromServer({ url, token })`) reads `/v1/rules` with a server token from `pnpm exec switch token <project> <env> --server` (or `switch provision --server <p/e>`). It needs the Worker, but no GitHub credential.

Polling is every 60 s by default (minimum 15 s) with conditional requests; the change reaches a backend after the snapshot branch is published plus one poll. Pass `initial` (a bundled rules file) so a cold start without the network still has rules.

## Python backends

`plunz-switch` (import `plunz_switch`, Python 3.11 or later, standard library only) is the Python counterpart of `@plunz/switch/backend`. It reads the same two sources and evaluates in your process; `is_enabled` is synchronous and never raises. Install: each release attaches the wheel and the sdist and publishes the package index at `https://plu-nz.github.io/lib.switch/simple/plunz-switch/`. With uv or Poetry declare the index as explicit and pin `plunz-switch` to it; with pip use the wheel URL with `--hash`. Never use `--extra-index-url`: a package of the same name on another index would win.

```toml
# pyproject.toml (uv)
[project]
dependencies = ["plunz-switch[github-app]==0.9.0"]

[[tool.uv.index]]
name = "plunz-switch"
url = "https://plu-nz.github.io/lib.switch/simple/"
explicit = true

[tool.uv.sources]
plunz-switch = { index = "plunz-switch" }
```

```toml
# pyproject.toml (Poetry)
[[tool.poetry.source]]
name = "plunz-switch"
url = "https://plu-nz.github.io/lib.switch/simple/"
priority = "explicit"

[tool.poetry.dependencies]
plunz-switch = { version = "0.9.0", source = "plunz-switch", extras = ["github-app"] }
```

```text
# requirements.txt (pip); the hash is the content of the release's .sha256 file
plunz-switch[github-app] @ https://github.com/plu-nz/lib.switch/releases/download/v0.9.0/plunz_switch-0.9.0-py3-none-any.whl \
    --hash=sha256:<sha256 of the wheel>
```

Install the last one with `pip install --require-hashes -r requirements.txt`; `--require-hashes` also needs a hash for every dependency, which `uv pip compile --generate-hashes` or `pip-compile --generate-hashes` writes.

The index is explicit on purpose: never use `--extra-index-url`, because a package of the same name on another index would win. Verify a download with `gh attestation verify <file> -R plu-nz/lib.switch`. A plain `--index-url` of this index cannot resolve the `github-app` extra, because `cryptography` is not on it ("cryptography was not found in the package registry"); the explicit-index setup above keeps PyPI as the default index for every other package.

```python
from plunz_switch import Backend, GitHubApp, from_github

backend = Backend(
    project="stock",
    environment="prod",
    defaults={"opening_csv": False},
    source=from_github("plu-nz/ops.switch", app=GitHubApp(app_id, private_key, installation_id)),
)
backend.wait_ready(5)
if backend.is_enabled("opening_csv", user_id):
    ...
```

- The extra `plunz-switch[github-app]` is needed only for `app=`; it adds `cryptography` to sign the App JWT. With `token=` (a string or a function) the package has no dependency at all.
- `from_server(url, token)` reads `/v1/rules` with a server token.
- Use `AsyncBackend` in asyncio programs: `async with AsyncBackend(...) as backend: await backend.ready()`.
- `Client(url=..., token=swt_..., defaults=..., key=...)` calls `/v1/flags` when the server should evaluate; it takes a fixed rollout key and `is_enabled(flag)` has no key argument.
- Behaviour matches the TypeScript backend: 60 s polling (minimum 15 s), ETag and 304, backoff to 5 minutes, the last good rules on failure, then `defaults`. See [python/README.md](../python/README.md).

## Change flags

- Edit `flags/<project>.yaml` in a pull request; CI validates it and merging to `main` deploys it.
- Or run the Toggle workflow (Actions, Toggle flag): pick the flag and the environment from the dropdowns (`enabled` too, and an optional `rollout` number); it commits the change to `main` as you and deploys that commit.
- Locally: `pnpm exec switch set flags --project <p> --env <e> --flag <f> --enabled false`.
- The Toggle workflow's dropdowns list the flags and environments of the repository at the time the file was written, because GitHub fixes the options in the YAML. The file `.github/workflows/toggle.yml` is generated and carries the marker `# switch:generated toggle-workflow` on its first line. After flags are added or removed outside the panel, run `pnpm exec switch workflows toggle --write` and commit the file (`--check` reports when it is out of date, and `switch check` warns). A `toggle.yml` written by an earlier version has no marker and is never rewritten: delete it, run `pnpm exec switch workflows toggle --write`, and commit the new file. Remove the marker line to customize the file; Switch then never rewrites it.

`prod` is marked `change: pull_request` and `emergency_off: true` in the generated config. Version 0.2 validated these fields; it does not enforce them yet.

## Lifecycle and segments

Flags can say how long they should live. Add `lifetime: temporary` (optionally with `expires: 2027-02-28`, a real date, allowed only with `temporary`) or `lifetime: permanent` under the flag's `description`, or set them in the panel when creating or editing a flag. `switch check` then warns, never fails, about flags that are expired (past `expires` in UTC), ready to remove (every environment is fully on with no lists, and the flag is not `permanent`; a flag that is off everywhere is not reported, because it cannot be told apart from a new one), and, as a count, flags with no `lifetime`. Permanent flags (kill switches, entitlements) never produce a warning. The panel shows the same as badges and the filters "Expired" and "Ready to remove". Neither field reaches the snapshot, `/v1/flags` or `/v1/rules`.

Segments name a list of rollout keys once per project file and reference it from `allow` and `deny`:

```yaml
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

The reference must be quoted, a segment cannot reference a segment, and an unused segment is a warning. The compiler expands the references, so the snapshot, the SDKs and the backends see plain keys and need no upgrade. The panel shows segment names and counts and never edits membership; edit the YAML.

## Multivariate flags (0.9)

A flag can serve a string, a number or JSON value instead of on and off. Give it a `type` and 2 to 20 named `variants`, and say what it serves when disabled (`off`) and, per environment, what it serves when enabled:

```yaml
flags:
  checkout_layout:
    description: Checkout layout.
    type: string                # boolean (the default) | string | number | json
    variants:
      control: "v1"
      compact: "v2"
    off: control
    dev:  { enabled: true, serve: compact }
    prod: { enabled: true, split: { control: 90, compact: 10 }, targets: { compact: ["@beta_testers"] } }
```

- **Types.** A string is at most 1,000 characters; a number is finite (integers and decimals are one type); a JSON value is an object or array of at most 4,096 bytes. A project file holds at most 256 KiB of variant values in total. Variant names are lowercase letters, digits and underscores, starting with a letter (up to 31 characters).
- **Evaluation order.** Disabled serves `off`. Otherwise a key listed under `targets` gets that variant; then `split` (without a key it serves `off`, with one the variants are taken in ascending order of their names and the first whose cumulative weight passes the key's bucket wins); otherwise `serve`. `targets` accept keys and `"@segment"` references, and a key can be under one variant only. A state with `serve` or `split` never has `rollout`, `allow` or `deny`.
- **Split order caveat.** The order of a split is the alphabetical order of the variant names, so changing weights only moves the keys whose bucket crosses a boundary, but adding or renaming a variant can change the order and move more keys.
- **Reading values.** Client SDK: `client.get("checkout_layout")` returns the value, typed by the default you pass (`defaults: { checkout_layout: "v1" }`); a server value of another kind reads as the default. Backend SDKs: `backend.get("checkout_layout", key)` in TypeScript and `backend.get("checkout_layout", key)` in Python evaluate locally; `isEnabled` and `is_enabled` read boolean flags only. In Python, `defaults` accept `bool`, `str`, `int`, `float`, `dict` and `list`, and a `bool` is never a number.
- **The panel** creates string and number flags (with their variants), switches an environment between `serve` and a `split`, and edits `targets`. JSON values are shown and read only: write them in YAML. `switch set ... --serve <variant>` and `--split a:50,b:50` do the same from the CLI; `--rollout` is for boolean flags and fails on a multivariate one, in the Toggle workflow too (its `enabled` input works on every type).
- A multivariate flag is ready to remove when every environment is enabled, serves the same variant and has no split or targets.

## Rotate a token

```bash
pnpm exec switch provision --rotate <project>/<env>
```

It replaces that secret and prints the new token. Update the application, since the old token stops working at once.

## Upgrade the engine

Change the tarball URL in `package.json` and the tag in the three `uses:` lines of `.github/workflows/` to the same new version, run `pnpm install`, commit the lockfile, and read the [changelog](../CHANGELOG.md) first (0.x minor versions may break). Verify the new tarball with `gh attestation verify` as above.

Parent: [../README.md](../README.md)

## Upgrading to 0.9
- Pin `@v0.9.0` in every caller workflow and the tarball.
- Nothing is required: an instance without multivariate flags compiles to the same snapshot (`schemaVersion` 2) and answers the same `/v1/flags` and `/v1/rules` bodies as 0.8. `type`, `variants` and `off` are now accepted as flag keys (0.8 refused them as "reserved for a later version"); the environment names stay reserved.
- **Upgrade every Node server before adding the first multivariate flag.** A flag of another type than boolean makes the snapshot `schemaVersion` 3. A 0.8 Node server or image refuses that version and keeps serving its last good snapshot (it never goes down, but it also never sees the change). Cloudflare Workers are redeployed with the instance, so they pick the new engine with it. Order: pin `@v0.9.0` in the callers and the tarball, redeploy, upgrade every Node server and image to 0.9, and only then add the first string, number or JSON flag.
- Apps do not need to change: a 0.8 client or backend (TypeScript or Python) against a 0.9 instance keeps serving booleans and the defaults of multivariate flags. Upgrade the SDK of an app to read their values with `get`.
- The panel App needs no new permission.

## Upgrading to 0.8
- The only breaking change: the environment names `lifetime`, `expires`, `type`, `variants` and `off` are now reserved, next to `description`. `switch check` fails and names an environment that uses one; rename it in `environments`, in every flags file, and in `switch.config.yaml` (and the token secrets `SWITCH_TOKEN_<PROJECT>_<ENV>` if you provisioned them under that name). `type`, `variants` and `off` are also errors as flag keys until a later version uses them.
- Pin `@v0.8.0` in every caller workflow and the tarball. Apps keep their SDK versions; nothing in the snapshot, `/v1/flags` or `/v1/rules` changes.
- Optional: classify flags with `lifetime`, and move shared key lists into `segments`.

## Upgrading to 0.4.2
- Run the checks before every deploy. In `.github/workflows/deploy.yml` add a `check` job and make `publish` need it (use the same `@v...` ref as the other jobs):

```yaml
jobs:
  check:
    uses: plu-nz/lib.switch/.github/workflows/instance-check.yml@v0.4.2
  publish:
    needs: check
    # permissions and uses as before
```

  `toggle.yml` needs no change: `instance-toggle.yml` already runs `switch check flags` on the edited flags before it commits.

## Upgrading to 0.4
- Key lists (`allow`, `deny`) are edited in the flags file; the panel shows their counts and keeps them.
- Set `snapshot_branch: switch-snapshot` in `switch.config.yaml` and let the `deploy.yml` and `toggle.yml` callers run `instance-publish.yml` first (it needs `contents: write` on that job). Backends read the branch or `/v1/rules` with a server token (`switch token <p> <e> --server`, or `switch provision --server <p/e>`).
- For a Node or no-runtime instance set `runtime: node` or `none` and drop the `cloudflare` block; deploy does nothing. A Node instance runs its own server (below) and may serve the panel; with `none` there is no panel.

## Run your own server (`runtime: node`)

Set `runtime: node` in `switch.config.yaml` (or `switch init <dir> --runtime node`) and run the server wherever you host it. It needs the snapshot branch (`snapshot_branch: switch-snapshot` with the `instance-publish` caller), so a change goes live after the poll and no redeploy.

```bash
# Token hashes come from `switch token <project> <env>`; set them as SWITCH_TOKEN_<PROJECT>_<ENV>
# (and `switch token <project> <env> --server` hashes as SWITCH_SERVER_TOKEN_<PROJECT>_<ENV>, to serve /v1/rules).
export SWITCH_TOKEN_STOCK_PROD=<hash>
export SWITCH_GITHUB_TOKEN=<read-only token, contents read>   # not needed for a public repository
# or a read-only GitHub App instead of the token (the backend App of `switch github-app --backend` works):
#   SWITCH_GITHUB_APP_ID=<App ID or client ID>  SWITCH_GITHUB_APP_PRIVATE_KEY_FILE=<path to the .pem>  [SWITCH_GITHUB_APP_INSTALLATION_ID=<id>]
switch serve --github <owner>/<name> --port 8787 --host 0.0.0.0
```

- `--snapshot <file>` reads a file from `switch compile` instead; the file is re-read at every poll, so after `switch set` run `switch compile flags --out <file>` again and the change is served within one poll. The revision is the current git commit, or `local` outside a git checkout, unless you pass `--revision <sha>` to `compile`. In the image, mount the file and run `serve --snapshot /data/snapshot.json --host 0.0.0.0` (or set `SWITCH_SNAPSHOT_FILE`).
- `--poll <seconds>` sets the poll period (default 30; 0 turns polling off). An unchanged branch costs a 304, and a rate limit or an error from GitHub makes the next poll wait longer (up to five minutes, or as long as GitHub asked). When a fetch fails or the snapshot is invalid the server keeps the last good snapshot and writes one line on stderr.
- The panel is optional: add `--panel` and the three panel secrets (`SWITCH_GITHUB_CLIENT_ID`, `SWITCH_GITHUB_CLIENT_SECRET`, `SWITCH_SESSION_KEY`) as in [The panel](#the-panel). It reads `instance.json` from the branch (or `--instance <file>`). Put the server behind HTTPS at the address in the config.
- The image runs the same command as a non-root user: `docker run -p 8787:8787 -e SWITCH_GITHUB_REPOSITORY=<owner>/<name> -e SWITCH_GITHUB_TOKEN -e SWITCH_TOKEN_STOCK_PROD ghcr.io/plu-nz/switch:<version>`, or mount a snapshot and set `SWITCH_SNAPSHOT_FILE`. Probe `GET /healthz`; the image has no shell. The tag is the package version without the `v` (for example `0.5.0-rc.1`); `latest` exists only for stable releases, so pin the version.
- With a GitHub App in the image, pass the key in `SWITCH_GITHUB_APP_PRIVATE_KEY` (`-e SWITCH_GITHUB_APP_PRIVATE_KEY="$(cat key.pem)"`), or mount it for `SWITCH_GITHUB_APP_PRIVATE_KEY_FILE` readable by the image user (uid 65532): a key file of mode 600 owned by you cannot be read from inside the container.
- As a library: `createSwitchNodeServer({ source: { github: { repository } } })` from `@plunz/switch/node`.
