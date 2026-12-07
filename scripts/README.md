# scripts

Build tooling. Not shipped to consumers.

- [build.mjs](build.mjs): bundles every entry point with esbuild and emits declarations with tsc into `dist/` (or the directory passed as the first argument).
- [check-dist.mjs](check-dist.mjs): builds into a temporary directory and fails if the committed `dist/` differs.

Parent: [../README.md](../README.md)
