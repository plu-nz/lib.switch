# schema

- [flags.schema.json](flags.schema.json): JSON Schema (draft 2020-12) for `flags/<project>.yaml`. Exported as `@plunz/switch/schema/flags.schema.json`.

The schema checks structure only. The compiler adds cross-checks that JSON Schema cannot express; see [../docs/contract.md](../docs/contract.md#yaml-flags-file).

The environment name `description` is reserved, because a flag object holds both its `description` and one state per environment. The schema excludes it from the `environments` items with `not` and from the flag-level environment pattern with a negative lookahead.

- [config.schema.json](config.schema.json): JSON Schema (draft 2020-12) for `switch.config.yaml`. Exported as `@plunz/switch/schema/config.schema.json`.
- [rules.schema.json](rules.schema.json): JSON Schema (draft 2020-12) for the rules document served by `/v1/rules` and published per project and environment on the snapshot branch. Exported as `@plunz/switch/schema/rules.schema.json`.

Parent: [../README.md](../README.md)
