# .github/workflows

- [ci.yml](ci.yml): runs on pushes to `main` and on pull requests. It calls the shared `pnpm-ci.yml` from `plu-nz/ops.workflows`, pinned by commit SHA. That workflow installs with `--frozen-lockfile`, runs the `verify` script (`pnpm check && pnpm test`: typecheck, dist freshness, and the test suite), then `pnpm run build`.

When bumping the pinned SHA, review the changes to `pnpm-ci.yml` in `plu-nz/ops.workflows` first.

Parent: [../README.md](../README.md)
