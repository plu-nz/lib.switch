# .github/workflows

- [integration.yml](integration.yml): runs on pushes to `main` and on pull requests. It calls the shared `pnpm-ci.yml` from `plu-nz/ops.workflows`, pinned by commit SHA. That workflow installs with `--frozen-lockfile`, runs the `verify` script (`pnpm check && pnpm test`: typecheck, dist freshness, and the test suite), then `pnpm run build`.

- [image.yml](image.yml): builds the Switch image for amd64 and arm64; pushes to ghcr.io with attestation on `v*` tags only (`<version>` such as `0.4.0-rc.1`; `latest` only for stable tags).
The `python` job of `integration.yml` installs `python/requirements-dev.txt` and runs ruff, mypy (strict) and pytest on Python 3.11 to 3.14, checks that `python/pyproject.toml` has the version of `package.json`, and builds the wheel and sdist. Its actions are pinned by SHA.

- [release.yml](release.yml): on `v*` tags, verifies, packs the tarball, builds the Python wheel and sdist once, attests all three, publishes the GitHub Release, and (job `pages`, the only one with Pages rights) rebuilds the PEP 503 index on GitHub Pages from every release. It needs Pages enabled with the source GitHub Actions and fails with a message otherwise. See [the contract](../../docs/contract.md#packaging-and-versioning).
- [instance-check.yml](instance-check.yml), [instance-cleanup.yml](instance-cleanup.yml), [instance-deploy.yml](instance-deploy.yml), [instance-publish.yml](instance-publish.yml), [instance-toggle.yml](instance-toggle.yml): reusable workflows (`workflow_call`) for Switch instances, called pinned to a release tag. See [the contract](../../docs/contract.md#reusable-workflows). `instance-cleanup.yml` deletes the `switch/...` head branch of a closed pull request (checks nothing out, `contents: write` on its one job). They are not triggered in this repository.

When bumping the pinned SHA, review the changes to `pnpm-ci.yml` in `plu-nz/ops.workflows` first.

Parent: [../../README.md](../../README.md)
