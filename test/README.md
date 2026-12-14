# test

Vitest suites, run with `pnpm test`.

- [vectors.json](vectors.json): shared test vectors (bucket, ETag, token hash). They were computed independently in Python; the TypeScript implementation must reproduce them. If one ever mismatches, recompute with an independent tool and find out which side is wrong before changing the file.
- [rollout.test.ts](rollout.test.ts): vectors, evaluation rules, ETag and `If-None-Match` handling, name patterns.
- [compiler.test.ts](compiler.test.ts): golden snapshot, schema violations, cross-checks, revision precedence, CLI, and `set` formatting preservation.
- [lifecycle-segments.test.ts](lifecycle-segments.test.ts): 0.8: a 0.7 file compiles byte-identically, lifecycle fields, reserved names, segment expansion and its errors, `switch check` findings on a fixed clock, and `switch set` preserving references.
- [multivariate.test.ts](multivariate.test.ts): 0.9: the `multivariate` vectors and `multivariateInstance`, compile, every error, rules and schema parity, snapshots (`schemaVersion` 2 byte for byte without multivariate flags, 3 with).
- [multivariate-sdk.test.ts](multivariate-sdk.test.ts): client `get` typing and kind matching, backend `get`.
- [compat-0.8.test.ts](compat-0.8.test.ts): the unchanged 0.8.0 client and backend bundles ([fixtures/v0.8/](fixtures/v0.8/README.md)) against a 0.9 instance.
- [multivariate-editing.test.ts](multivariate-editing.test.ts): 0.9 editing: `setFlag` and `createFlag` on multivariate flags, replay, the panel API (state, serve, split, targets, create, pull request update), `switch set --serve/--split`, the toggle workflow.
- [conformance.ts](conformance.ts): the HTTP API suite, parameterized by a runtime adapter: auth, isolation, ETag and 304, keys, rollout distribution, CORS, routing, reserved paths, logging. Not a test file itself.
- [cloudflare.test.ts](cloudflare.test.ts): runs the conformance suite on the Cloudflare adapter.
- [server.test.ts](server.test.ts): `createSwitchApp` and its `secret` option.
- [config.test.ts](config.test.ts): `switch.config.yaml` validation and `switch check` with a config.
- [init.test.ts](init.test.ts): `switch init` output, pins, validation, prompts, refusal to overwrite.
- [provision.test.ts](provision.test.ts): `switch provision` against a mocked Cloudflare API: secrets, idempotency, rotate, errors, `gh`.
- [panel-toggle.test.ts](panel-toggle.test.ts): the panel rewriting the generated toggle workflow with a flag change: one commit on both routes, the fallback without `workflows`, customized files, two pull requests.
- [toggle-workflow.test.ts](toggle-workflow.test.ts): the generated toggle workflow (options, determinism, placeholder, pin) and `switch workflows toggle`.
- [workflows.test.ts](workflows.test.ts): policy for the reusable workflows and the caller workflows `switch init` emits.
- [instance-e2e.test.ts](instance-e2e.test.ts): `init` into a temp directory, then `check`, `compile`, and a typecheck against the built package.
- [package.test.ts](package.test.ts): package exports and agreement between the config schema and the contract.
- [flags-edit.test.ts](flags-edit.test.ts): create, describe, delete, and project-file edits; the standalone validator's freshness and parity with runtime Ajv.
- [instance-compile.test.ts](instance-compile.test.ts): `switch compile` writing `.switch/instance.json`.
- [flags-replay.test.ts](flags-replay.test.ts): the semantic replay of a pull request onto a newer `main` (operations, real conflicts, already applied, comments).
- [panel.test.ts](panel.test.ts): the panel against a mocked GitHub: sign-in, session and refresh, request protection, state, changes and routing, deploys, assets.
- [panel-pulls.test.ts](panel-pulls.test.ts): accepting, discarding, and updating pull requests from the panel against the mocked GitHub: guards, merge methods, protection, branch deletion, and the replay of conflicting pull requests.
- [panel-browser.test.ts](panel-browser.test.ts): headless Chromium against the built Worker and the mock GitHub: sign-in, changes, emergency off, conflict, delete, create, language, sign-out, lifecycle badges and filters, and lifecycle editing. Also runs axe-core in both themes. Skipped when Chromium cannot launch; `SWITCH_PANEL_SHOTS=<dir>` also saves mobile screenshots. Set `SWITCH_PANEL_SHOTS=<dir>` to also save screenshots at 375, 768 and 1280 px, light and dark.
- [ui-budget.test.ts](ui-budget.test.ts): the panel assets stay under 150 KB gzipped, hashed, without `eval`.
- [github-app.test.ts](github-app.test.ts): the registration URL parameters and `switch github-app`.
- [github-mock.ts](github-mock.ts): the in-memory GitHub REST and OAuth used by the panel tests.
- [bundle.test.ts](bundle.test.ts): the built Worker bundles contain no `eval` or `new Function` and run the panel.
- [fixtures/](fixtures/README.md): YAML inputs and the hand-written golden snapshot.
- [client.test.ts](client.test.ts): SDK behaviour with a fake fetch, fake timers, and stubbed document and window events.
- [sha256.test.ts](sha256.test.ts): known vectors for the SDK's internal SHA-256.

Parent: [../README.md](../README.md)
