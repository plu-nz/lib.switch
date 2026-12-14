# Plan: 0.8, flag lifecycle and segments

Status: approved by the owner on 2026-12-13, under the kit decision (`decisions/2026-12-11-switch-gitops-kit.md` in the PLUNZ context repository, "Flag kinds, segments and lifecycle"). [plan-0.9.md](plan-0.9.md) follows it with multivariate flags.

## Goal

Flags say whether they are temporary or permanent, and when a temporary flag should be gone; `switch check` and the panel point out flags that are expired or ready to remove. Projects declare named segments of rollout keys once and reference them from `allow` and `deny`. Neither feature changes the snapshot, `/v1/flags`, `/v1/rules` or any SDK: an adopter upgrades the instance and keeps every app on its current SDK.

## Settled design

### Reserved names

- Flag-level keys reserved now, for this release and the next: `description`, `lifetime`, `expires`, `type`, `variants`, `off`. None of them can be an environment name (`RESERVED_ENVIRONMENTS` in `src/contract.ts`, the flags schema, and the config schema).
- `type`, `variants` and `off` are reserved here so that 0.9 does not break instances a second time. Using them as flag keys in 0.8 is an error ("reserved for a later version").
- `switch check` on an instance that already has an environment with one of these names fails with a message naming the environment. This is the only breaking change of 0.8; the CHANGELOG says so.

### Lifecycle

```yaml
flags:
  new_checkout:
    description: New checkout flow.
    lifetime: temporary        # temporary | permanent; optional
    expires: 2027-02-28        # optional, only with temporary
    dev:  { enabled: true }
    prod: { enabled: true, rollout: 30 }
```

- `lifetime` is optional. Absent means unclassified, and existing files stay valid.
- `expires` is a calendar date `YYYY-MM-DD` (plain or quoted in YAML; the `yaml` 1.2 core schema reads it as a string). It is allowed only with `lifetime: temporary`, and it must be a real date (`2027-02-30` is an error).
- Neither field reaches the snapshot or the rules document, like `description`.
- Findings, computed from the current files only (no history):
  - **Expired:** `lifetime: temporary` and `expires` before today in UTC.
  - **Ready to remove:** not `permanent`, and every environment is `enabled: true` with `rollout: 100` and no lists. A flag that is disabled everywhere is not a finding: without history it cannot be told apart from a flag that was just created.
  - **Unclassified:** no `lifetime`. Reported only as a count, so old instances are not flooded.
  - Permanent flags (kill switches, entitlements) never produce a finding.
- `switch check` prints the findings as warnings, never failures, after the existing output (the same policy as the stale `toggle.yml` warning in 0.7). The date comes from an injectable clock, so tests are fixed.
- `switch set` and the toggle workflow preserve both fields.

### Segments

```yaml
project: pallet
environments: [dev, prod]
segments:
  beta_testers:
    description: Pilot stores.
    keys: [k_9f2a, k_77c1]
flags:
  beta_search:
    description: New search.
    dev:  { enabled: true }
    prod: { enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01] }
```

- `segments` is an optional top-level map in each `flags/<project>.yaml`. Segments belong to their project: rollout keys are per app (Pallet's key is a salted hash of its Supabase host), so an instance-wide segment would mix unrelated keys.
- Segment names follow the flag pattern `^[a-z][a-z0-9_]{0,62}$`. Each segment requires `description` (1 to 300 characters) and `keys` (unique list keys, at most 500).
- In `allow` and `deny`, an item that starts with `@` is a segment reference: `@` plus a segment name. List keys already exclude `@`, so a reference is never a key. In YAML the item must be quoted (`"@beta_testers"`), because `@` cannot start a plain scalar; the error message says so.
- A segment cannot reference another segment. A referenced segment must exist in the same file. An unused segment is a `switch check` warning.
- The compiler expands references in place. After expansion, the existing rules apply to the resulting list: at most 500 keys, no duplicates (a key reached twice, directly and through a segment, is merged silently), and no key in both `allow` and `deny` (the error names the segment the key came from).
- The snapshot holds only the expanded, sorted keys. `/v1/rules`, the snapshot `schemaVersion` (2), the client and the backend SDKs are unchanged. An instance that uses no segments compiles to a byte-identical snapshot.
- This is not attribute segmentation, which stays out of scope.

### Panel

- `GET /panel/api/state` gains, per flag, `lifetime`, `expires` and the findings, and per state the segment names referenced in `allow` and `deny` next to the existing key counts. The contract's Panel API section is updated.
- The flag table and cards show a badge for temporary or permanent, and one for expired or ready to remove; the filters gain "Expired" and "Ready to remove".
- Creating and editing a flag sets `lifetime` and `expires`. Segment membership stays read-only, as key lists are: the panel shows the segment names and counts and preserves `segments` and every reference on each edit, including the replay of conflicting pull requests (0.6).
- New strings in English, Portuguese and Spanish. Light and dark themes pass the existing axe audit.

### Generated toggle workflow

- Unchanged inputs. The workflow edits through the same comment-preserving editor, so lifecycle fields and segment references survive a toggle.

## Workstreams

A is first and settles the schema. B and C then run in parallel, each in its own Lab worktree. D follows them.

- **A. Contract and compiler.**
  - Reserved names (contract, schemas, config check).
  - Lifecycle fields and segments in `flags.schema.json`, the generated validator, and the compiler cross-checks.
  - Segment expansion in the compiler; snapshot unchanged.
  - `docs/contract.md` and `src/contract.ts` in the same change.
- **B. CLI.** Findings and warnings in `switch check` with an injectable clock; `switch set` and the toggle path preserve the new fields and references.
- **C. Panel.** API state fields, badges, filters, lifecycle editing, read-only segments, preservation on edit and on pull request replay, i18n, component and browser tests.
- **D. Release and docs.**
  - `docs/adopting.md` (lifecycle, segments, the reserved names), the schema README, the CHANGELOG with upgrade steps, `0.8.0-rc.1`, then `0.8.0`.
  - Upgrade `plu-nz/ops.switch` to 0.8.0 after the owner's approval.

## Acceptance

- `pnpm check`, `pnpm test` and `pnpm build` pass with a fresh `dist/`. The Python job passes unchanged (no Python change is expected).
- A flags file from 0.7 without the new fields compiles to a byte-identical snapshot, and `/v1/flags` and `/v1/rules` answer byte-identical bodies.
- A file with segments compiles to the same snapshot as the same file with the references written out by hand.
- Errors with a test each: unknown segment, nested reference, unquoted `@` reference, more than 500 keys after expansion, a key in both lists through a segment, `expires` without `temporary`, an impossible date, a reserved environment name, `type`/`variants`/`off` used in 0.8.
- `switch check` reports expired and ready-to-remove flags as warnings with exit code 0, on a fixed date.
- The panel shows the badges and filters, edits `lifetime` and `expires`, and leaves `segments` and references byte-for-byte intact after a toggle, a rollout change, and a pull request update.
- The toggle workflow keeps lifecycle fields and references after a run.

## Out of scope

- Editing segment membership or key lists in the panel.
- Instance-wide segments and attribute rules.
- Finding flag references in application code.
- Scheduled reports or issues for stale flags (warnings in `switch check` and the panel only).
- Multivariate flags ([plan-0.9.md](plan-0.9.md)).

## Open items

- None.
