# Adopting Switch

Stub for 0.2; the full guide (install by tarball, attestation verification) lands with the release workflow.

## Start an instance

```bash
switch init my-instance --repository <owner>/<name> --address https://switch.example.com
cd my-instance && pnpm install        # commit pnpm-lock.yaml
```

See [contract.md](contract.md#cli) for every `init` and `provision` option and [contract.md](contract.md#reusable-workflows) for the workflows.

## Cloudflare API tokens

Switch never creates the deploy token. Create both tokens in the Cloudflare dashboard (Manage Account, API Tokens), scoped to the one account and the one zone of the instance.

| Token | Used by | Permissions |
| --- | --- | --- |
| Provisioning, in `CLOUDFLARE_API_TOKEN` for one `switch provision` run | your terminal | Account: Workers Scripts: Edit. Zone: Zone: Read. |
| Deploy, repository secret `CLOUDFLARE_API_TOKEN` | `instance-deploy.yml` | Account: Workers Scripts: Edit. Zone: Workers Routes: Edit, DNS: Edit, Zone: Read (for the custom domain). |

The deploy token may be the same token if it has all of these permissions. The account ID is not secret: it goes in the repository variable named by `cloudflare.account_id_var`.

## Order

1. `switch init`, `pnpm install`, commit, push to a new repository.
2. Set the repository secret `CLOUDFLARE_API_TOKEN` and the variable for the account ID (`switch provision --github` can do it).
3. Push to `main`: the deploy workflow creates the Worker and the custom domain.
4. `switch provision`: creates one token per project and environment, sets their hashes as Worker secrets, and prints the raw tokens once. Run it again for tokens added later; `--rotate <project>/<env>` replaces one.

Parent: [../README.md](../README.md)
