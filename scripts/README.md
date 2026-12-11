# scripts

Build tooling. Not shipped to consumers.

- [build.mjs](build.mjs): bundles every entry point with esbuild and emits declarations with tsc into `dist/` (or the directory passed as the first argument).
- [gen-validator.mjs](gen-validator.mjs): generates `src/flags/validator.generated.ts` (standalone Ajv validator, no `eval`); `pnpm build` runs it, `--check` fails when stale. [gen-validator.d.mts](gen-validator.d.mts) types it for the tests.
- [build-ui.mjs](build-ui.mjs) (with [build-ui.d.mts](build-ui.d.mts)): builds `src/panel-ui/` with Vite in memory and writes `src/server/panel/ui-assets.generated.ts`; `--check` fails when it is stale.
- [gen-icons.mjs](gen-icons.mjs): regenerates `src/panel-ui/icons/*.png`.
- [check-dist.mjs](check-dist.mjs): builds into a temporary directory and fails if the committed `dist/` differs.

Parent: [../README.md](../README.md)
