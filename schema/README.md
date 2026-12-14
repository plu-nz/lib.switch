# schema

- [flags.schema.json](flags.schema.json): JSON Schema (draft 2020-12) for `flags/<project>.yaml`. Exported as `@plunz/switch/schema/flags.schema.json`.

The schema checks structure only. The compiler adds cross-checks that JSON Schema cannot express; see [../docs/contract.md](../docs/contract.md#yaml-flags-file).

The environment names `description`, `lifetime`, `expires`, `type`, `variants` and `off` are reserved, because a flag object holds both its own fields (`description`, `lifetime`, `expires`) and one state per environment, and `type`, `variants` and `off` are kept for multivariate flags. The schema excludes them from the `environments` items with `not: {enum}` (also in the config schema) and from the flag-level environment pattern with a negative lookahead. `type`, `variants` and `off` as flag keys fall through to `additionalProperties: false` and are reported by the compiler as reserved. The optional top-level `segments` map and the `@name` references in `allow` and `deny` are checked here for shape only; the compiler resolves them.

- [config.schema.json](config.schema.json): JSON Schema (draft 2020-12) for `switch.config.yaml`. Exported as `@plunz/switch/schema/config.schema.json`.
- [rules.schema.json](rules.schema.json): JSON Schema (draft 2020-12) for the rules document served by `/v1/rules` and published per project and environment on the snapshot branch. Exported as `@plunz/switch/schema/rules.schema.json`.

Parent: [../README.md](../README.md)
