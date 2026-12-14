/**
 * Semantic replay of a pull request's change onto a newer `main`. Two panel pull requests opened from the
 * same `main` rewrite the same lines (`flags: {}` becomes a mapping), so git calls them conflicting even
 * though they touch different flags. The replay reads the change as flag-level operations (from the file at
 * the merge base and at the pull request head) and applies them to the current `main` text with the
 * comment-preserving editors. Nothing is stored in the pull request. Runtime-neutral; the validator is injected.
 */
import { createFlagWith, deleteFlagWith, describeFlagWith, setFlagWith, setLifecycleWith, type FlagState } from "./edit.js";
import { CompileError } from "./errors.js";
import type { CheckFile, FlagsFile } from "./parse.js";

/** One flag-level change a pull request makes. */
export type FlagOp =
  | { type: "add"; flag: string }
  | { type: "delete"; flag: string }
  | { type: "describe"; flag: string; description: string }
  | { type: "lifecycle"; flag: string; lifetime: "temporary" | "permanent" | null; expires: string | null }
  | {
      type: "set";
      flag: string;
      environment: string;
      enabled?: boolean;
      rollout?: number;
      /** Multivariate flags: the variant served, or the weights (one of the two), and the whole `targets` map. */
      serve?: string;
      split?: Record<string, number>;
      targets?: Record<string, string[]>;
    };

/** `main` changed what the pull request changes, to something else: nothing can be merged by guessing. */
export class ReplayConflict extends Error {
  constructor(
    readonly flag: string | undefined,
    readonly environment: string | undefined,
    readonly reason: string,
  ) {
    super(reason);
    this.name = "ReplayConflict";
  }
}

interface NormState {
  enabled: boolean;
  rollout: number;
  allow: string[];
  deny: string[];
  /** The rule of a multivariate state: `{ serve }` or `{ split }` (maps sorted), or `{}`. */
  rule: { serve?: string; split?: [string, number][] };
  /** Entries sorted by variant name; references stay as written. */
  targets: [string, string[]][];
}

const sortedEntries = <T>(map: Record<string, T> | undefined): [string, T][] =>
  Object.entries(map ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

function norm(state: unknown): NormState {
  const s = state as {
    enabled: boolean;
    rollout?: number;
    allow?: string[];
    deny?: string[];
    serve?: string;
    split?: Record<string, number>;
    targets?: Record<string, string[]>;
  };
  const rule: NormState["rule"] = {};
  if (s.serve !== undefined) rule.serve = s.serve;
  if (s.split !== undefined) rule.split = sortedEntries(s.split);
  return { enabled: s.enabled, rollout: s.rollout ?? 100, allow: s.allow ?? [], deny: s.deny ?? [], rule, targets: sortedEntries(s.targets) };
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** `type`, `variants` and `off` of a flag; `null` for a boolean flag. Only edited in YAML. */
function typed(file: FlagsFile, flag: string): unknown {
  const body = file.flags[flag];
  if (body?.["type"] === undefined) return null;
  return { type: body["type"], variants: sortedEntries(body["variants"] as Record<string, unknown>), off: body["off"] };
}

function describeOf(file: FlagsFile, flag: string): string {
  return String(file.flags[flag]?.["description"]);
}
type Lifecycle = { lifetime: "temporary" | "permanent" | null; expires: string | null };
function lifecycleOf(file: FlagsFile, flag: string): Lifecycle {
  const body = file.flags[flag];
  return {
    lifetime: (body?.["lifetime"] as "temporary" | "permanent" | undefined) ?? null,
    expires: (body?.["expires"] as string | undefined) ?? null,
  };
}
function stateOf(file: FlagsFile, flag: string, env: string): NormState {
  return norm(file.flags[flag]?.[env]);
}
/** The whole definition of a flag in a comparable shape. */
function definition(file: FlagsFile, flag: string): unknown {
  return {
    description: describeOf(file, flag),
    lifecycle: lifecycleOf(file, flag),
    typed: typed(file, flag),
    states: file.environments.map((env) => [env, stateOf(file, flag, env)]),
  };
}
const lists = (s: NormState): boolean => s.allow.length > 0 || s.deny.length > 0;
function unsupported(what: string): CompileError {
  return new CompileError([`${what}; resolve this pull request by hand on GitHub`]);
}

/** The operations that turn `base` into `head`. Throws `CompileError` for changes the replay does not cover. */
export function diffOps(base: FlagsFile, head: FlagsFile): FlagOp[] {
  if (base.project !== head.project || !same(base.environments, head.environments)) {
    throw unsupported("The pull request changes the project or its environments");
  }
  // Segment definitions are edited in YAML only; a pull request that changes them is resolved by hand.
  if (!same(base.segments ?? {}, head.segments ?? {})) throw unsupported("The pull request edits segments");
  const ops: FlagOp[] = [];
  for (const flag of Object.keys(head.flags)) {
    if (!Object.hasOwn(base.flags, flag)) {
      if (head.environments.some((env) => lists(stateOf(head, flag, env)))) {
        throw unsupported(`The new flag "${flag}" has allow or deny keys`);
      }
      if (head.flags[flag]?.["type"] === "json") throw unsupported(`The new flag "${flag}" has JSON values`);
      ops.push({ type: "add", flag });
      continue;
    }
    if (!same(typed(base, flag), typed(head, flag))) {
      throw unsupported(`The pull request edits the type or variants of "${flag}"`);
    }
    if (describeOf(base, flag) !== describeOf(head, flag)) {
      ops.push({ type: "describe", flag, description: describeOf(head, flag) });
    }
    if (!same(lifecycleOf(base, flag), lifecycleOf(head, flag))) {
      ops.push({ type: "lifecycle", flag, ...lifecycleOf(head, flag) });
    }
    for (const environment of head.environments) {
      const a = stateOf(base, flag, environment);
      const b = stateOf(head, flag, environment);
      if (!same(a.allow, b.allow) || !same(a.deny, b.deny)) {
        throw unsupported(`The pull request edits allow or deny keys of "${flag}" in "${environment}"`);
      }
      const op: FlagOp = { type: "set", flag, environment };
      if (a.enabled !== b.enabled) op.enabled = b.enabled;
      if (a.rollout !== b.rollout) op.rollout = b.rollout;
      if (!same(a.rule, b.rule)) {
        const bs = head.flags[flag]?.[environment] as { serve?: string; split?: Record<string, number> };
        if (bs.serve !== undefined) op.serve = bs.serve;
        else if (bs.split !== undefined) op.split = bs.split;
        else throw unsupported(`The pull request removes serve or split of "${flag}" in "${environment}"`);
      }
      if (!same(a.targets, b.targets)) op.targets = (head.flags[flag]?.[environment] as { targets?: Record<string, string[]> }).targets ?? {};
      if (op.enabled !== undefined || op.rollout !== undefined || op.serve !== undefined || op.split !== undefined || op.targets !== undefined) ops.push(op);
    }
  }
  for (const flag of Object.keys(base.flags)) if (!Object.hasOwn(head.flags, flag)) ops.push({ type: "delete", flag });
  return ops;
}

/** Environments in which the operations change a flag state, in the order of the file. */
export function affectedEnvironments(file: FlagsFile, ops: readonly FlagOp[]): string[] {
  const touched = new Set<string>();
  for (const op of ops) {
    if (op.type === "add") for (const env of file.environments) touched.add(env);
    else if (op.type === "set") touched.add(op.environment);
  }
  return file.environments.filter((env) => touched.has(env));
}

export interface ReplayInput {
  /** File name such as `stock.yaml`. */
  name: string;
  /** The file at the merge base of `main` and the pull request; undefined when the pull request creates it. */
  base: string | undefined;
  /** The file at the pull request head. */
  head: string;
  /** The file on `main` now; undefined when it does not exist there. */
  current: string | undefined;
}

export interface ReplayResult {
  /** The file as it must be on `main` after the pull request. Equals `current` when `main` already has everything. */
  text: string;
  ops: FlagOp[];
  /** `main` already holds the result: there is nothing left to merge. */
  applied: boolean;
}

function parsed(check: CheckFile, name: string, text: string): FlagsFile {
  const r = check({ name, text });
  if (!r.data) throw new CompileError(r.problems);
  return r.data;
}

/** Applies the pull request's operations to the current text of `main`. Throws `ReplayConflict` or `CompileError`. */
export function replayWith(check: CheckFile, input: ReplayInput): ReplayResult {
  const { name } = input;
  const head = parsed(check, name, input.head);
  if (input.base === undefined) {
    if (input.current === undefined) return { text: input.head, ops: [], applied: false };
    if (input.current === input.head) return { text: input.current, ops: [], applied: true };
    throw new ReplayConflict(undefined, undefined, `${name} was created on main in the meantime`);
  }
  if (input.current === undefined) throw new ReplayConflict(undefined, undefined, `${name} was deleted from main in the meantime`);
  const base = parsed(check, name, input.base);
  const ops = diffOps(base, head);
  if (input.current === input.base) return { text: input.head, ops, applied: input.head === input.current };
  let text = input.current;
  let cur = parsed(check, name, text);
  if (cur.project !== base.project || !same(cur.environments, base.environments)) {
    throw new ReplayConflict(undefined, undefined, `The environments of ${name} changed on main`);
  }
  const project = base.project;
  for (const op of ops) {
    const { flag } = op;
    switch (op.type) {
      case "add": {
        if (Object.hasOwn(cur.flags, flag)) {
          if (same(definition(cur, flag), definition(head, flag))) break;
          throw new ReplayConflict(flag, undefined, `The flag "${flag}" already exists on main with a different definition`);
        }
        const headBody = head.flags[flag] ?? {};
        const multivariate = headBody["type"] !== undefined;
        const states: Record<string, FlagState> = {};
        for (const env of head.environments) {
          const s = headBody[env] as FlagState;
          states[env] = multivariate ? { enabled: s.enabled, serve: s.serve, split: s.split, targets: s.targets } : { enabled: s.enabled, rollout: s.rollout ?? 100 };
        }
        const { lifetime, expires } = lifecycleOf(head, flag);
        text = createFlagWith(check, text, {
          name,
          project,
          flag,
          description: describeOf(head, flag),
          lifetime: lifetime ?? undefined,
          expires: expires ?? undefined,
          ...(multivariate
            ? {
                type: headBody["type"] as "string" | "number",
                variants: headBody["variants"] as Record<string, string | number>,
                off: headBody["off"] as string,
              }
            : {}),
          states,
        });
        break;
      }
      case "delete": {
        if (!Object.hasOwn(cur.flags, flag)) break;
        if (!same(definition(cur, flag), definition(base, flag))) {
          throw new ReplayConflict(flag, undefined, `The flag "${flag}" changed on main, so it cannot be deleted by this pull request`);
        }
        text = deleteFlagWith(check, text, { name, project, flag });
        break;
      }
      case "describe": {
        if (!Object.hasOwn(cur.flags, flag)) throw new ReplayConflict(flag, undefined, `The flag "${flag}" was deleted on main`);
        const now = describeOf(cur, flag);
        if (now === op.description) break;
        if (now !== describeOf(base, flag)) {
          throw new ReplayConflict(flag, undefined, `The description of "${flag}" changed on main`);
        }
        text = describeFlagWith(check, text, { name, project, flag, description: op.description });
        break;
      }
      case "lifecycle": {
        if (!Object.hasOwn(cur.flags, flag)) throw new ReplayConflict(flag, undefined, `The flag "${flag}" was deleted on main`);
        const now = lifecycleOf(cur, flag);
        const want = { lifetime: op.lifetime, expires: op.expires };
        if (same(now, want)) break;
        if (!same(now, lifecycleOf(base, flag))) {
          throw new ReplayConflict(flag, undefined, `The lifetime or expiry of "${flag}" changed on main`);
        }
        text = setLifecycleWith(check, text, { name, project, flag, ...want });
        break;
      }
      case "set": {
        const environment = op.environment;
        if (!Object.hasOwn(cur.flags, flag)) throw new ReplayConflict(flag, environment, `The flag "${flag}" was deleted on main`);
        const now = stateOf(cur, flag, environment);
        const was = stateOf(base, flag, environment);
        const pending: { enabled?: boolean; rollout?: number; serve?: string; split?: Record<string, number>; targets?: Record<string, string[]> } = {};
        for (const key of ["enabled", "rollout"] as const) {
          const want = op[key];
          if (want === undefined || now[key] === want) continue;
          if (now[key] !== was[key]) {
            throw new ReplayConflict(flag, environment, `"${flag}" in ${environment} changed on main (${key})`);
          }
          (pending as Record<string, unknown>)[key] = want;
        }
        if (op.serve !== undefined || op.split !== undefined) {
          const want = norm({ enabled: true, ...(op.serve !== undefined ? { serve: op.serve } : { split: op.split }) }).rule;
          if (!same(now.rule, want)) {
            if (!same(now.rule, was.rule)) throw new ReplayConflict(flag, environment, `"${flag}" in ${environment} changed on main (serve or split)`);
            if (op.serve !== undefined) pending.serve = op.serve;
            else if (op.split !== undefined) pending.split = op.split;
          }
        }
        if (op.targets !== undefined) {
          const want = sortedEntries(op.targets);
          if (!same(now.targets, want)) {
            if (!same(now.targets, was.targets)) throw new ReplayConflict(flag, environment, `"${flag}" in ${environment} changed on main (targets)`);
            pending.targets = op.targets;
          }
        }
        if (Object.keys(pending).length > 0) {
          text = setFlagWith(check, text, { name, project, env: environment, flag, ...pending });
        }
        break;
      }
    }
    cur = parsed(check, name, text);
  }
  return { text, ops, applied: text === input.current };
}
