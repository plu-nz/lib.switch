# Plan: 0.9, multivariate flags

Status: approved by the owner on 2026-12-13, under the kit decision (`decisions/2026-12-11-switch-gitops-kit.md` in the PLUNZ context repository, "Flag kinds, segments and lifecycle"). It follows [plan-0.8.md](plan-0.8.md), whose reserved names and segments it relies on.

## Goal

A flag can serve a string, a number or a JSON value chosen among named variants, per environment: one fixed variant, a stable percentage split, or variants targeted at keys and segments. This covers remote configuration and experiments with more than two arms. Evaluation stays on the server for browsers, which receive evaluated values and never rules. Apps on 0.8 SDKs keep working and read their defaults for the new flags.

## Settled design

### YAML

```yaml
flags:
  checkout_layout:
    description: Checkout layout.
    type: string               # boolean (default) | string | number | json
    variants:
      control: "v1"
      compact: "v2"
    off: control               # served when the flag is disabled
    dev:  { enabled: true, serve: compact }
    prod: { enabled: true, split: { control: 50, compact: 50 }, targets: { compact: ["@beta_testers"] } }
```

- `type` absent or `boolean` is today's flag: `enabled`, `rollout`, `allow`, `deny`, with no change. `variants`, `off`, `serve`, `split` and `targets` are errors on it.
- For `string`, `number` and `json`:
  - `variants` holds 2 to 20 entries. Names follow `^[a-z][a-z0-9_]{0,30}$`.
  - Values match the type. A string has at most 1,000 characters. A number is a finite JSON number (YAML `.inf` and `.nan` are errors); integers and decimals are one type. A JSON value is an object or an array, at most 4,096 bytes in compact form.
  - The compact size of all variant values in one project file is at most 256 KB, so the snapshot bundled into a Worker stays small.
  - `off` is required and names a variant.
- A multivariate state has a required `enabled` and none of `rollout`, `allow` or `deny`.
  - When `enabled: true`, exactly one of `serve` (a variant name) or `split` is required. A disabled state may keep either, valid, for the next time it is enabled.
  - `split` maps variant names to integer weights from 0 to 100 that sum to 100. An omitted variant weighs 0.
  - `targets` (optional) maps variant names to lists of list keys and segment references (0.8). After expansion a state holds at most 500 distinct keys across its targets, and a key in two variants is an error that names both.
- `lifetime` and `expires` (0.8) apply as they do to boolean flags. A multivariate flag is "ready to remove" when every environment is disabled, or every environment is enabled, serves the same variant, and has no split or targets.

### Evaluation

Shared by the server, the TypeScript SDKs and the Python SDK, with cases in `test/vectors.json` (`multivariate`). For a multivariate state and an optional key:

1. `enabled: false` serves `off`.
2. With a key: a key in `targets[v]` serves `v`.
3. With `split`: without a key it serves `off`, as a boolean rollout under 100 is false without a key. With a key, `b = bucket(flag, key)` (today's function, 0 to 99), the variants are taken in ascending code-point order of their names, and the first variant whose cumulative weight exceeds `b` is served.
4. Otherwise it serves `serve`.

The result is the variant's value, not its name. Changing weights moves only the keys whose bucket crosses a boundary; adding or renaming variants can shift the order, and `docs/adopting.md` says so.

### Snapshot

- A multivariate state in the snapshot is self-contained: `{"type":"string","variants":{"compact":"v2","control":"v1"},"off":"control","enabled":true,"split":{"compact":50,"control":50}}`, plus `targets` with sorted expanded keys when non-empty. Keys are sorted at every level, including inside JSON values, so bodies and ETags are deterministic.
- `schemaVersion` 3 is written only when the instance has at least one multivariate flag; otherwise the compiler still writes 2, byte-identical to 0.8. Servers accept 1, 2 and 3.
- A 0.8 Node server or image reading the snapshot branch rejects version 3 and keeps its last good snapshot. `docs/adopting.md` and the CHANGELOG say to upgrade every server before adding the first multivariate flag; the Worker is always rebuilt with the compiler, so Cloudflare instances need nothing extra.

### `/v1/flags`

- The body keeps its shape: `{"flags":{...},"revision":"<sha>"}`, flag names sorted. Values are now booleans, strings, numbers, objects or arrays. The ETag rule is unchanged.
- 0.8 browser clients already ignore non-boolean values, so they use their defaults for multivariate flags.
- An instance without multivariate flags answers byte-identical bodies.

### Rules document

- `schemaVersion` stays 1. Multivariate flags go in a new optional top-level member `multivariate`, after `flags`, in the snapshot state's form with members ordered `type`, `variants`, `off`, `enabled`, `serve`, `split`, `targets`. Boolean flags stay in `flags`, and a name never appears in both.
- `parseRules` in 0.8 (TypeScript and Python) ignores unknown top-level members, so 0.8 backends keep reading the document and use their defaults for multivariate flags. The contract already says readers must ignore unknown top-level fields; a test pins that behaviour for 0.8-shaped readers.
- `schema/rules.schema.json` gains the optional member.

### Client SDK (`@plunz/switch/client`)

- `FlagValue = boolean | string | number | JsonObject | JsonArray`. `createSwitchClient<D extends Record<string, FlagValue>>`, and `get<K>(k): D[K]`.
- A server value is used only when its kind matches the default's: boolean, string, number, array, or plain object. Otherwise `get` returns the default. The cache keeps every value the server sent, so a default added later still resolves after a 304.
- Everything else (polling, keys, 401, storage fingerprint) is unchanged.

### Backend SDK (`@plunz/switch/backend`)

- New `get(flag, key?)`, typed by `defaults` like the client, reads both `flags` and `multivariate`. `isEnabled` keeps its meaning and reads boolean flags only; on a multivariate flag it answers the default.
- Fail-safe rules are unchanged: never throws, never waits, last good rules, then defaults.

### Python (`plunz_switch`)

- Client and backend modes gain `get(flag, key=None)`; `defaults` accept `bool`, `str`, `int`, `float`, `dict` and `list`. A `bool` is never a number, and `int` and `float` are one kind. Sync and asyncio interfaces both. Standard library only.

### Panel

- Create a `string` or `number` flag with its variants and `off`. `json` flags are created in YAML; the panel shows their values read-only, formatted.
- Per environment, for every multivariate flag including `json`: `enabled`, a choice between `serve` (variant dropdown) and `split` (weights that must sum to 100, validated before saving), and `targets` with a key-list editor that accepts keys and segment references.
- Boolean `allow` and `deny` stay read-only, as in 0.8.
- Commit messages follow the existing form: `flags: set pallet/prod/checkout_layout serve=compact`, `split=compact:50,control:50`.
- The pull request replay (0.6) handles the new fields as field-level operations.
- New strings in English, Portuguese and Spanish; the axe audit passes in light and dark.

### CLI and toggle workflow

- `switch set` gains `--serve <variant>`. `--rollout` on a multivariate flag is an error; splits and targets are edited in YAML or the panel.
- The generated `toggle.yml` lists multivariate flags too. `enabled` works as a kill switch for them; a non-blank `rollout` on a multivariate flag fails with a message.

## Workstreams

E is first and settles the contract. F, G and H then run in parallel, each in its own Lab worktree. I follows them, and J follows the release.

- **E. Contract and compiler.**
  - Schema, compiler cross-checks and limits; snapshot v3 written only when needed; the `multivariate` rules member and its schema.
  - The shared evaluation in `src/rollout.ts` and the `multivariate` vectors, recomputed independently.
  - `docs/contract.md` and `src/contract.ts` in the same change.
- **F. TypeScript runtime.** Server `/v1/flags` with mixed values, the client SDK typing and kind matching, the backend `get`, conformance on Cloudflare and Node.
- **G. Python.** `get` in both modes, sync and asyncio, vectors, ruff, mypy strict, pytest on 3.11 to 3.14.
- **H. Panel and CLI.** Creation and editing, the key-list editor, replay, `switch set --serve`, the toggle workflow generator and `instance-toggle.yml`, i18n and tests.
- **I. Release and docs.** `docs/adopting.md` (types, evaluation order, upgrading apps, split order), the CHANGELOG, `0.9.0-rc.1`, then `0.9.0`.
- **J. PLUNZ instance.** Upgrade `plu-nz/ops.switch` after the owner's approval. A first real multivariate flag waits for a product need.

## Acceptance

- `pnpm check`, `pnpm test` and `pnpm build` pass with a fresh `dist/`. The Python job passes, and `python -m build` succeeds.
- Every evaluator (server, TypeScript client through the server, TypeScript backend, Python) passes the same vectors, including the multivariate cases. The boolean vectors are unchanged.
- An instance without multivariate flags compiles to a byte-identical snapshot (`schemaVersion` 2) and answers byte-identical `/v1/flags` and `/v1/rules` bodies.
- A 0.8 client and a 0.8 backend (TypeScript and Python), run against a 0.9 instance with multivariate flags, keep serving their boolean flags and the defaults of the multivariate ones.
- Errors with a test each: wrong value type, too many variants, oversized string, JSON or project total, non-finite number, unknown `off`, `serve` or split variant, weights not summing to 100, enabled state without `serve` or `split`, a key in two targets, boolean fields on a multivariate state, multivariate fields on a boolean one.
- The panel creates a string flag, switches an environment from `serve` to a split and back, edits targets, and survives a pull request update; JSON values are read-only.
- The conformance suite passes on Cloudflare and on Node, with and without the panel.

## Out of scope

- Editing JSON values in the panel.
- Editing boolean `allow` and `deny` lists in the panel (the targets editor makes it a small follow-up).
- The variant name in `/v1/flags` responses, experiment metrics, and any telemetry.
- Attribute rules, prerequisites between flags, and scheduled changes.
- OpenFeature providers.

## Open items

- None.
