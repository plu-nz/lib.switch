# scripts

Build tooling. Not shipped to consumers.

- [build.mjs](build.mjs): bundles every entry point with esbuild and emits declarations with tsc into `dist/` (or the directory passed as the first argument).
- [gen-validator.mjs](gen-validator.mjs): generates `src/flags/validator.generated.ts` (standalone Ajv validator, no `eval`); `pnpm build` runs it, `--check` fails when stale. [gen-validator.d.mts](gen-validator.d.mts) types it for the tests.
- [build-ui.mjs](build-ui.mjs) (with [build-ui.d.mts](build-ui.d.mts)): builds `src/panel-ui/` with Vite in memory and writes `src/server/panel/ui-assets.generated.ts`; `--check` fails when it is stale.
- [gen-icons.mjs](gen-icons.mjs): regenerates `src/panel-ui/icons/*.png`.
- [pages-index.mjs](pages-index.mjs) (with [pages-index.d.mts](pages-index.d.mts)): builds the PEP 503 index for GitHub Pages from the list of releases (`gh api --paginate --slurp .../releases`); the release workflow runs it. `test/pages-index.test.ts` runs it against a fake release list.
- [check-dist.mjs](check-dist.mjs): builds into a temporary directory and fails if the committed `dist/` differs.

Parent: [../README.md](../README.md)
