# Adopting Switch

Switch is a GitOps feature-flag engine. You run your own instance: a private repository that holds your flags and a Cloudflare Worker that serves them. This guide takes an organization from nothing to a working instance and a client reading its flags. Command details are in [contract.md](contract.md#cli).

## Prerequisites

- Node 24 and pnpm 12.16.1.
- A GitHub repository for the instance (private is fine) and the `gh` CLI, authenticated.
- A Cloudflare account with the domain of the instance as a zone (for example `switch.example.com` under `example.com`).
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
  init my-instance --repository <owner>/<name> --address https://switch.example.com
cd my-instance
pnpm install          # creates pnpm-lock.yaml; commit it
```

`init` asks for anything you leave out of the flags and never overwrites files. It writes the config, a first flags file, the Worker entry, `wrangler.jsonc`, `CODEOWNERS` (check the owner), and three small workflows that call the reusable ones in `plu-nz/lib.switch` at the same tag. Then create the repository and push:

```bash
git init -b main && git add -A && git commit -m "feat: start the Switch instance"
gh repo create <owner>/<name> --private --source . --push
```

CI runs `instance-check.yml` on the first push; fix anything it reports before continuing.

## Cloudflare API tokens

Switch never creates the deploy token. Create both in the Cloudflare dashboard (Manage Account, API Tokens), scoped to the one account and the one zone.

| Token | Used by | Permissions |
| --- | --- | --- |
| Provisioning, in `CLOUDFLARE_API_TOKEN` for one `switch provision` run | your terminal | Account: Workers Scripts: Edit. Zone: Zone: Read. |
| Deploy, repository secret `CLOUDFLARE_API_TOKEN` | `instance-deploy.yml` | Account: Workers Scripts: Edit. Zone: Workers Routes: Edit, DNS: Edit, Zone: Read (for the custom domain). |

One token can serve both if it has every permission above. The account ID is not secret: it goes in the repository variable named by `cloudflare.account_id_var` in `switch.config.yaml` (default `CLOUDFLARE_ACCOUNT_ID`).

## First deploy

Set the repository secret and variable, then push to `main` (or run the Deploy workflow):

```bash
gh secret set CLOUDFLARE_API_TOKEN -R <owner>/<name>
gh variable set CLOUDFLARE_ACCOUNT_ID -R <owner>/<name> --body <account id>
```

The workflow compiles the flags, runs `wrangler deploy`, which creates the Worker and the custom domain, and waits until `<address>/healthz` reports the deployed commit.

## Create the tokens

```bash
export CLOUDFLARE_API_TOKEN=<provisioning token> CLOUDFLARE_ACCOUNT_ID=<account id>
pnpm exec switch provision          # add --github to set the GitHub secret and variable with gh
```

It checks the zone, then sets one Worker secret per project and environment (only the token hash is stored) and prints the raw tokens once. Store each token in the secret store of the application that uses it. Running it again changes nothing; it only fills in tokens for projects and environments added since.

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

## Change flags

- Edit `flags/<project>.yaml` in a pull request; CI validates it and merging to `main` deploys it.
- Or run the Toggle workflow (Actions, Toggle flag): it commits the change to `main` as you and deploys that commit.
- Locally: `pnpm exec switch set flags --project <p> --env <e> --flag <f> --enabled false`.

`prod` is marked `change: pull_request` and `emergency_off: true` in the generated config. Version 0.2 validates these fields; it does not enforce them yet.

## Rotate a token

```bash
pnpm exec switch provision --rotate <project>/<env>
```

It replaces that secret and prints the new token. Update the application, since the old token stops working at once.

## Upgrade the engine

Change the tarball URL in `package.json` and the tag in the three `uses:` lines of `.github/workflows/` to the same new version, run `pnpm install`, commit the lockfile, and read the [changelog](../CHANGELOG.md) first (0.x minor versions may break). Verify the new tarball with `gh attestation verify` as above.

Parent: [../README.md](../README.md)
