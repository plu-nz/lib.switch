# lib.switch

Switch is the PLUNZ feature-flag engine. Your flags live as YAML files in a Git repository you own, every change is a commit, and a small server (a Cloudflare Worker, a Node process, or none at all) serves them to tiny SDKs for browsers, TypeScript backends and Python backends.

This repository is the reusable engine only: it holds no flags and deploys nothing. Each adopter runs its own **instance**, a separate repository created by `switch init`.

Status: 0.9.0. Boolean and multivariate flags, key lists and segments, the web panel, the TypeScript and Python SDKs, the Cloudflare and Node runtimes and the container image. See [CHANGELOG.md](CHANGELOG.md).

## Why Switch

- **Git is the database.** Flags are reviewed, versioned and reverted like code. There is no flag database, no vendor account and no per-seat price.
- **Cheap to run.** One Cloudflare Worker (the free plan suits many apps; check Cloudflare's current limits), your own Node server, or no server at all (backends read a Git branch).
- **Safe by default.** Apps ship with local defaults and keep working offline or when the server is down. Tokens are stored only as hashes. Flags drive UI and behaviour, never authorization.
- **Private.** No logging, no telemetry, no identifiers beyond the rollout key you choose.
- **Small.** Zero runtime dependencies in the TypeScript package; the Python SDK uses the standard library only.

## How it works

```mermaid
flowchart LR
  subgraph engine["lib.switch (this repository)"]
    cli["switch CLI"]
    wf["Reusable workflows"]
    sdks["SDKs and runtimes"]
  end

  subgraph instance["Your instance repository"]
    yaml["flags/*.yaml<br/>switch.config.yaml"]
    main(["main branch"])
    snap(["switch-snapshot branch"])
  end

  people(["People"]) -- "pull request, panel,<br/>Toggle workflow or CLI" --> yaml
  yaml --> main
  main -- "check, compile, publish" --> snap
  main -- "deploy" --> worker["Flag server<br/>Cloudflare Worker or Node"]
  snap -. "polled" .-> worker

  worker -- "GET /v1/flags" --> browser["Browser or app<br/>@plunz/switch/client"]
  worker -- "GET /v1/rules" --> backend["Backend<br/>TypeScript or Python SDK"]
  snap -. "read directly" .-> backend

  engine -. "pinned by tag" .-> instance
```

1. **Write.** A flag is a few lines of YAML in `flags/<project>.yaml`. People change it in a pull request, in the web panel, with the Toggle workflow in GitHub Actions, or with `switch set`.
2. **Compile.** On every push to `main`, the instance's workflows (thin callers of this repository's reusable ones) validate the files and compile them into a deterministic JSON snapshot.
3. **Publish.** The snapshot and one rules file per project and environment are committed to the `switch-snapshot` branch. On Cloudflare, the Worker is redeployed with the new snapshot built in.
4. **Read.** Browsers ask the server for evaluated flags (`/v1/flags`) and never see the rules. Backends keep a local copy of the rules (from the branch or `/v1/rules`) and evaluate in process, with no network call per request.

### The life of a change

```mermaid
sequenceDiagram
  autonumber
  actor Dev as Person
  participant Panel as Panel or Toggle workflow
  participant GH as Instance repo (main)
  participant CI as Deploy workflow
  participant Srv as Flag server
  participant App as App with the SDK

  Dev->>Panel: turn on new_checkout in prod
  alt environment is change: direct
    Panel->>GH: commit to main as the person
  else environment is change: pull_request
    Panel->>GH: open a pull request labelled switch
    Dev->>GH: review and merge
  end
  GH->>CI: push to main
  CI->>CI: switch check, then switch compile
  CI->>GH: publish snapshot to switch-snapshot
  CI->>Srv: deploy (Cloudflare) or picked up on poll (Node)
  CI-->>Panel: deploy and live status
  App->>Srv: GET /v1/flags with If-None-Match
  Srv-->>App: 200 with new values, or 304 when unchanged
```

On Cloudflare a change is live when the deploy finishes and the panel shows it. Clients poll every 30 seconds while the page is visible and refresh on focus; backends poll every 60 seconds by default (15 seconds minimum).

## Core concepts

| Concept | What it is | Example |
| --- | --- | --- |
| Instance | Your repository with the flags and the workflows, plus the server it deploys. | `acme/switch` at `https://switch.acme.com` |
| Project | One app or service. One YAML file per project. | `flags/checkout.yaml` |
| Environment | A stage of a project, with its own state and token. | `dev`, `prod` |
| Flag | A boolean, or a string, number or JSON value chosen among named variants. | `new_checkout` |
| Rollout key | A stable identifier used for percentages and lists. The browser SDK creates a random one by default. | a user or store ID |
| Segment | A named list of rollout keys, referenced as `"@name"`. | `"@beta_testers"` |
| Client token (`swt_`) | Lets an app read the evaluated flags of one project and environment. | in the browser bundle |
| Server token (`sws_`) | Lets a backend read the raw rules. Never in browsers. | in the backend's secrets |

A flags file:

```yaml
project: checkout
environments: [dev, prod]
segments:
  beta_testers:
    description: Pilot stores.
    keys: [store_17, store_42]
flags:
  new_checkout:
    description: The redesigned checkout.
    lifetime: temporary
    expires: 2027-03-31
    dev:  { enabled: true }
    prod: { enabled: true, rollout: 10, allow: ["@beta_testers"] }
  checkout_layout:
    description: Checkout layout experiment.
    type: string
    variants: { control: "v1", compact: "v2" }
    off: control
    dev:  { enabled: true, serve: compact }
    prod: { enabled: true, split: { control: 90, compact: 10 } }
```

### How a boolean flag is evaluated

```mermaid
flowchart TD
  start(["is new_checkout on for key k?"]) --> en{"enabled?"}
  en -- no --> off(["off"])
  en -- yes --> key{"key given?"}
  key -- no --> full1{"rollout = 100?"}
  full1 -- yes --> on(["on"])
  full1 -- no --> off
  key -- yes --> deny{"k in deny?"}
  deny -- yes --> off
  deny -- no --> allow{"k in allow?"}
  allow -- yes --> on
  allow -- no --> full2{"rollout = 100?"}
  full2 -- yes --> on
  full2 -- no --> bucket{"bucket(flag, k) below rollout?"}
  bucket -- yes --> on
  bucket -- no --> off
```

`bucket(flag, k)` is the first 4 bytes of SHA-256 of `flag:k`, as a number modulo 100. The same key always lands in the same bucket for a flag, so raising the rollout from 10 to 20 keeps the first 10% and adds more. Every SDK and runtime shares this function and the test vectors in [test/vectors.json](test/vectors.json).

Multivariate flags follow the same idea: disabled serves `off`; otherwise a key listed under `targets` gets that variant, then `split` assigns variants by bucket, otherwise `serve` applies. The full rules are in [docs/contract.md](docs/contract.md).

## What is in the package

```mermaid
flowchart TB
  subgraph build["Build and operate"]
    cli["switch CLI<br/>init, check, compile, set,<br/>token, provision, github-app, serve"]
    workflows["Reusable workflows<br/>instance-check, -publish, -deploy,<br/>-toggle, -cleanup"]
    schema["JSON Schemas<br/>flags, config, rules"]
  end
  subgraph serve["Serve"]
    server["@plunz/switch/server<br/>runtime-neutral Hono app"]
    cf["@plunz/switch/cloudflare<br/>Worker adapter"]
    node["@plunz/switch/node<br/>Node server, ghcr.io/plu-nz/switch"]
    panel["Panel<br/>web app at the same address"]
  end
  subgraph read["Read"]
    client["@plunz/switch/client<br/>browsers and apps"]
    backend["@plunz/switch/backend<br/>TypeScript servers"]
    py["plunz-switch<br/>Python servers"]
  end
  server --> cf
  server --> node
  panel --- server
```

| Entry point | Use it for |
| --- | --- |
| `switch` (CLI) | Scaffold an instance, validate and compile flags, mint and provision tokens, edit flags, run the Node server. |
| `@plunz/switch/client` | Browsers and apps: `createSwitchClient({ url, token, defaults })` with `get`, `subscribe`, `ready`, `refresh`, `close`. Caches the last answer and falls back to the defaults. |
| `@plunz/switch/backend` | TypeScript servers (Node, Bun, Deno, Workers): `createSwitchBackend(...)` with `fromGitHub` or `fromServer`; synchronous `isEnabled` and `get`. |
| [`plunz-switch`](python/README.md) | Python 3.11+ servers: `Backend`, `AsyncBackend`, `Client`, `AsyncClient`, same sources and behaviour. |
| `@plunz/switch/server` | `createSwitchApp(snapshot, { secret })`, the HTTP API for any Fetch-API runtime. |
| `@plunz/switch/cloudflare` | `createSwitchWorker(snapshot, { instance })`, the Worker entry `switch init` generates. `@plunz/switch/worker` is a deprecated alias. |
| `@plunz/switch/node` | `createSwitchNodeServer({ source })`, also run by `switch serve` and the image `ghcr.io/plu-nz/switch`. |
| `.github/workflows/instance-*.yml` | Check, publish, deploy, toggle and cleanup, called by every instance at a pinned tag. |
| `@plunz/switch/schema/*.schema.json` | Editor validation of flags files, `switch.config.yaml` and rules documents. |

## Adopting Switch

### Pick a runtime

```mermaid
flowchart TD
  q1{"Do browsers or mobile apps<br/>need the flags?"}
  q1 -- yes --> q2{"Do you have a Cloudflare zone<br/>for a custom domain?"}
  q2 -- yes --> cfr["runtime: cloudflare<br/>Worker deployed by CI, panel included"]
  q2 -- no --> nodr["runtime: node<br/>run switch serve or the image yourself"]
  q1 -- "no, only backends" --> q3{"Want the web panel<br/>or /v1/rules?"}
  q3 -- yes --> nodr
  q3 -- no --> none["runtime: none<br/>backends read the switch-snapshot branch"]
```

| Runtime | Server | Panel | Live after a change | Needs |
| --- | --- | --- | --- | --- |
| `cloudflare` (default) | Worker on your custom domain | yes | the deploy (about a minute) | Cloudflare account and zone, two API tokens |
| `node` | `switch serve` or `ghcr.io/plu-nz/switch`, behind your HTTPS | optional (`--panel`) | publish plus one poll (30 s by default) | a host, a read-only GitHub token or App |
| `none` | none | no | publish plus one backend poll | a read-only GitHub token or App per backend |

### Steps

```mermaid
flowchart LR
  a["1. Install<br/>verify the release"] --> b["2. switch init<br/>create the instance"]
  b --> c["3. Push<br/>to GitHub"]
  c --> d["4. Secrets<br/>and first deploy"]
  d --> e["5. switch provision<br/>mint tokens"]
  e --> f["6. Use the SDK<br/>in your app"]
  f -. optional .-> g["7. Panel<br/>GitHub App"]
```

The commands below are the Cloudflare path. [docs/adopting.md](docs/adopting.md) has every detail, the Cloudflare token permissions, the Node runtime, the panel setup and the upgrade notes.

**Prerequisites.** Node 24, pnpm 12.16.1, the `gh` CLI signed in, a GitHub repository for the instance (private is fine, a personal account works), and a Cloudflare zone for the address (a `*.workers.dev` address is not supported).

1. **Install and verify** a release. There is no npm package: releases are GitHub Releases with a tarball, its SHA-256 and a build provenance attestation.

   ```bash
   VERSION=0.9.0
   gh release download "v$VERSION" -R plu-nz/lib.switch -p "plunz-switch-$VERSION.tgz"
   gh attestation verify "plunz-switch-$VERSION.tgz" -R plu-nz/lib.switch
   ```

2. **Create the instance.** `init` asks for anything you leave out and never overwrites files.

   ```bash
   pnpm dlx "https://github.com/plu-nz/lib.switch/releases/download/v$VERSION/plunz-switch-$VERSION.tgz" \
     init my-switch --repository acme/switch --address https://switch.acme.com --owner @acme/platform
   cd my-switch && pnpm install
   ```

   It writes this layout:

   ```text
   my-switch/
   ├── switch.config.yaml        address, runtime, environments and their change policy
   ├── flags/
   │   └── example.yaml          one file per project
   ├── src/index.ts              the Worker: createSwitchWorker(snapshot, { instance })
   ├── wrangler.jsonc            custom domain, workers.dev and observability off
   ├── package.json              @plunz/switch pinned to the release tarball
   ├── .github/
   │   ├── CODEOWNERS            who reviews flags and config
   │   └── workflows/
   │       ├── integration.yml   check every push and pull request
   │       ├── deploy.yml        check, publish and deploy on main
   │       ├── toggle.yml        flip a flag from the Actions tab
   │       └── cleanup.yml       delete merged switch/* branches
   ├── README.md
   └── AGENTS.md
   ```

3. **Push it to GitHub.** The Integration workflow checks the first push.

   ```bash
   git init -b main && git add -A && git commit -m "feat: start the Switch instance"
   gh repo create acme/switch --private --source . --push
   ```

4. **Set the deploy secret and the account ID, then push to `main`.** The Deploy workflow creates the Worker and its custom domain and waits until `/healthz` reports the commit.

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN -R acme/switch
   gh variable set CLOUDFLARE_ACCOUNT_ID -R acme/switch --body <account id>
   ```

5. **Mint the tokens.** One per project and environment; only their hashes are stored as Worker secrets, and the raw tokens are printed once.

   ```bash
   CLOUDFLARE_API_TOKEN=<provisioning token> CLOUDFLARE_ACCOUNT_ID=<account id> \
     pnpm exec switch provision
   ```

6. **Read the flags in your app** (next section).

7. **Optional: the panel.** `pnpm exec switch github-app --org acme` prints a prefilled GitHub App registration, `pnpm exec switch provision --panel` stores its secrets, and the next deploy serves the panel at your address. See [The panel](docs/adopting.md#the-panel) and [how sign-in works](docs/panel-sign-in.md).

To try an instance before any Cloudflare or GitHub App setup, run it locally with `pnpm dev` (Wrangler on `http://localhost:8787`) or `switch serve --snapshot`; see [Try it locally](docs/adopting.md#try-it-locally).

### Read flags in your code

In a browser or app, with a client token. The server evaluates; the app never sees the rules.

```ts
import { createSwitchClient } from "@plunz/switch/client";

const flags = createSwitchClient({
  url: "https://switch.acme.com",
  token: "swt_...",                     // this project and environment
  defaults: { new_checkout: false, checkout_layout: "v1" },
});
await flags.ready;
if (flags.get("new_checkout")) { /* ... */ }
```

In a TypeScript backend, evaluating locally:

```ts
import { createSwitchBackend, fromServer } from "@plunz/switch/backend";

const flags = createSwitchBackend({
  project: "checkout",
  environment: "prod",
  defaults: { new_checkout: false },
  source: fromServer({ url: "https://switch.acme.com", token: "sws_..." }),
  // or fromGitHub({ repository: "acme/switch", token }) to read the switch-snapshot branch
});
await flags.ready;
if (flags.isEnabled("new_checkout", user.id)) { /* ... */ }
```

In Python (installation from the release index is in [python/README.md](python/README.md)):

```python
from plunz_switch import Backend, from_server

backend = Backend(
    project="checkout",
    environment="prod",
    defaults={"new_checkout": False},
    source=from_server("https://switch.acme.com", "sws_..."),
)
backend.wait_ready(5)
if backend.is_enabled("new_checkout", user_id):
    ...
```

Every SDK answers from the last good rules when the source fails, and from `defaults` before the first answer or without a token.

### Change flags

| Way | Who | What happens |
| --- | --- | --- |
| Panel at your address | people with push access to the instance repository (others see it read-only) | Commits as that person, or opens a pull request when the environment is `change: pull_request`. Accept and Discard pull requests there, then follow the deploy. |
| Toggle workflow (Actions tab) | people who can run workflows | Pick the flag and environment from dropdowns; it commits to `main` and deploys. |
| Pull request on `flags/*.yaml` | anyone | CI validates it; merging deploys it. |
| `pnpm exec switch set flags --project checkout --env prod --flag new_checkout --enabled false` | locally | Edits the YAML, keeping comments, ready to commit. |

The generated config sets `prod` to `change: pull_request` with `emergency_off: true`: turning a flag **off** in production can go straight to `main` during an incident, while everything else waits for review. Protect `main` and keep `CODEOWNERS` so that review is enforced by GitHub, not only by the panel.

## Security model

```mermaid
flowchart LR
  browser["Browser<br/>swt_ client token"] -- "evaluated values only" --> srv["Flag server"]
  backend["Backend<br/>sws_ server token"] -- "rules of one project and env" --> srv
  srv -- "compares SHA-256 hashes" --> secrets[("Worker or env secrets<br/>hashes only")]
  person["Person in the panel"] -- "their own GitHub token" --> repo[("Instance repository")]
```

- A token is bound to one project and environment. The server stores only its SHA-256 hash; `switch provision --rotate` replaces one at once.
- Client tokens see evaluated values, never the rules, lists or other projects. Server tokens are for backends only and never go in a browser.
- The panel acts with each person's own GitHub token through a GitHub App, so it can do nothing that person could not do in the repository, and branch protection still applies.
- No request logging, no telemetry. The browser SDK sends only `Authorization`, `X-Switch-Key` and `If-None-Match`.
- Flags control behaviour and UI, never authorization.

## FAQ

**Do I need Cloudflare?**
No. Use `runtime: node` to run `switch serve` or the image `ghcr.io/plu-nz/switch` on any host, or `runtime: none` when only backends read flags and the `switch-snapshot` branch is enough. Cloudflare is the default because the instance workflows deploy it for you.

**Can I use a `*.workers.dev` address?**
No. The address must be an `https://` origin on a domain whose zone is in your Cloudflare account; `switch provision` fails without one.

**What happens when the flag server is down?**
Apps keep working. The browser SDK serves its cached answer, then the `defaults` you passed; backends keep the last good rules, then the defaults; a Node server keeps its last good snapshot. All of them retry with backoff up to five minutes.

**How long until a change is live?**
On Cloudflare, when the Deploy workflow finishes; the panel follows it to "Live". Browsers see it on their next poll (every 30 seconds while the page is visible, and on focus). Backends see it after the snapshot branch is published plus one poll (60 seconds by default, 15 at least).

**Why is my flag at 50% always false?**
A rollout below 100 needs a rollout key. The browser SDK sends a random key stored in `localStorage` unless you pass `key` (for example the user ID, to stay consistent across devices). Backends take the key in `isEnabled(flag, key)`. Without a key only fully rolled-out flags are on.

**Does the same user always get the same result?**
Yes. The bucket depends only on the flag name and the key, so raising a rollout keeps everyone who was already in. For a split, changing weights moves only the keys near a boundary, but adding or renaming a variant can reorder the split and move more keys.

**Can I use a flag to protect a feature?**
No. Flags decide what to show or which code path to take. Anything a user must not reach still needs a server-side permission check.

**Can one instance serve several apps?**
Yes. Each app is a project with its own `flags/<project>.yaml`, environments and tokens. A token reads one project and environment only.

**Can I use another language or platform?**
Yes. `GET /v1/flags` with `Authorization: Bearer swt_...` (and `X-Switch-Key` for rollouts) returns JSON; a backend can read the rules files from the `switch-snapshot` branch or `GET /v1/rules`. The [contract](docs/contract.md) and the [test vectors](test/vectors.json) are enough to write a client. There is no OpenFeature adapter.

**Is review enforced on a private repository on GitHub Free?**
Only by the panel and `CODEOWNERS`. Branch protection and rulesets on private repositories need a paid GitHub plan or a public repository; without them a person who can push can bypass review.

**How do I clean up old flags?**
Give flags a `lifetime` (`temporary`, optionally with `expires`, or `permanent`). `switch check` and the panel then flag the expired ones and the ones ready to remove (on everywhere, with no lists). Delete them from the YAML and from your code.

**The Toggle workflow does not list my new flag.**
GitHub fixes its dropdowns in the YAML file. The panel rewrites `toggle.yml` when it adds or removes a flag; after editing flags by hand, run `pnpm exec switch workflows toggle --write` and commit it.

**The panel answers `503 not_configured`.**
Its three secrets are missing. Register the GitHub App with `switch github-app`, run `switch provision --panel`, and deploy again.

**A token leaked. What now?**
Run `pnpm exec switch provision --rotate <project>/<env>` (or `--rotate-server <project>/<env>` for a server token). The old token stops working at once; update the app with the new one.

**Why is there no npm package?**
Releases are GitHub Releases with a build provenance attestation you can check with `gh attestation verify`, and instances pin the exact tarball URL.

## Install

Releases are GitHub Releases with the tarball `plunz-switch-X.Y.Z.tgz`, a SHA-256 file and a build provenance attestation; there is no npm publishing. The Python package is attached to the same release and served from an explicit package index (see [python/README.md](python/README.md)).

```bash
gh attestation verify plunz-switch-X.Y.Z.tgz -R plu-nz/lib.switch
pnpm add -D https://github.com/plu-nz/lib.switch/releases/download/vX.Y.Z/plunz-switch-X.Y.Z.tgz
```

To upgrade an instance, change the tarball URL and the `@vX.Y.Z` tag of every workflow caller together, run `pnpm install`, and read the [changelog](CHANGELOG.md) and the upgrade notes in [docs/adopting.md](docs/adopting.md#upgrade-the-engine) first: 0.x minor versions may break.

## Contents

- [docs/](docs/README.md): the [contract](docs/contract.md), the [adoption guide](docs/adopting.md), [panel sign-in](docs/panel-sign-in.md), and the version plans.
- [schema/](schema/README.md): JSON Schemas for flags files, `switch.config.yaml` and rules documents.
- [src/](src/README.md): contract types, rollout helpers, SDKs, server, runtime adapters, panel, compiler.
- [python/](python/README.md): the Python SDK.
- [test/](test/README.md): tests and shared vectors.
- [scripts/](scripts/README.md): build tooling.
- [dist/](dist/README.md): committed build output.
- .github/: [workflows/](.github/workflows/README.md): CI and the reusable instance workflows.
- [AGENTS.md](AGENTS.md): agent and contributor instructions, commands, dependency policy.
- [CHANGELOG.md](CHANGELOG.md)
- [LICENSE](LICENSE): MIT.

## Development

Node 24 and pnpm 12.16.1.

```bash
pnpm install --frozen-lockfile
pnpm verify && pnpm build
```

`pnpm verify` (typecheck, stale `dist/` check, tests) is what CI runs. Contract changes update [docs/contract.md](docs/contract.md), [src/contract.ts](src/contract.ts) and [test/vectors.json](test/vectors.json) together; see [AGENTS.md](AGENTS.md).
