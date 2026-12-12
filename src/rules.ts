/**
 * The rules document that backends read, and the validation shared by snapshot and rules parsing.
 * Runtime-neutral: no Node APIs.
 */
import {
  ENVIRONMENT_RE,
  FLAG_RE,
  LIST_KEY_RE,
  MAX_LIST_KEYS,
  PROJECT_RE,
  REVISION_RE,
  RULES_SCHEMA_VERSION,
  type FlagState,
  type RulesDocument,
  type RulesFlag,
  type Snapshot,
} from "./contract.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Problems of one key list (an array of unique rollout keys without `@`, at most 500). Empty when valid. */
export function listProblems(name: string, value: unknown): string[] {
  if (!Array.isArray(value)) return [`${name} must be an array`];
  const problems: string[] = [];
  if (value.length > MAX_LIST_KEYS) problems.push(`${name} holds more than ${MAX_LIST_KEYS} keys`);
  const seen = new Set<string>();
  for (const key of value) {
    if (typeof key !== "string" || !LIST_KEY_RE.test(key)) {
      problems.push(`${name} has a key that is not 1 to 128 printable ASCII characters without "@"`);
      break;
    }
    if (seen.has(key)) {
      problems.push(`${name} repeats a key`);
      break;
    }
    seen.add(key);
  }
  return problems;
}

/** Problems of a state (`enabled`, `rollout`, optional `allow` and `deny`), or an empty array. */
export function stateProblems(state: unknown): string[] {
  if (
    !isRecord(state) ||
    typeof state["enabled"] !== "boolean" ||
    !Number.isInteger(state["rollout"]) ||
    (state["rollout"] as number) < 0 ||
    (state["rollout"] as number) > 100
  ) {
    return ["not a valid state"];
  }
  const problems: string[] = [];
  for (const list of ["allow", "deny"] as const) {
    if (state[list] !== undefined) problems.push(...listProblems(list, state[list]));
  }
  if (problems.length === 0 && Array.isArray(state["allow"]) && Array.isArray(state["deny"])) {
    const deny = new Set(state["deny"] as string[]);
    if ((state["allow"] as string[]).some((k) => deny.has(k))) problems.push("a key is in both allow and deny");
  }
  return problems;
}

/** The state as written to snapshots and rules: lists only when non-empty, sorted. */
export function normalizeState(state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">): RulesFlag {
  const out: RulesFlag = { enabled: state.enabled, rollout: state.rollout };
  if (state.allow && state.allow.length > 0) out.allow = [...state.allow].sort();
  if (state.deny && state.deny.length > 0) out.deny = [...state.deny].sort();
  return out;
}

/** The rules document of one project and environment of a snapshot. Throws when it does not exist. */
export function buildRules(snapshot: Snapshot, project: string, environment: string): RulesDocument {
  const flags = snapshot.projects[project]?.environments[environment];
  if (!flags) throw new Error(`no environment "${environment}" in project "${project}"`);
  const out: Record<string, RulesFlag> = {};
  for (const name of Object.keys(flags).sort()) out[name] = normalizeState(flags[name] as FlagState);
  return { schemaVersion: RULES_SCHEMA_VERSION, revision: snapshot.revision, project, environment, flags: out };
}

/** Exact text of a rules document: compact JSON, fixed key order, flags sorted by name. */
export function serializeRules(rules: RulesDocument): string {
  return JSON.stringify(rules);
}

/** Throws unless `value` is a valid rules document (version 1); returns it typed. */
export function parseRules(value: unknown): RulesDocument {
  const fail = (what: string): never => {
    throw new Error(`invalid rules: ${what}`);
  };
  if (!isRecord(value)) return fail("not an object");
  if (value["schemaVersion"] !== RULES_SCHEMA_VERSION) return fail(`unsupported schemaVersion; expected ${RULES_SCHEMA_VERSION}`);
  if (typeof value["revision"] !== "string" || !REVISION_RE.test(value["revision"])) return fail("revision");
  if (typeof value["project"] !== "string" || !PROJECT_RE.test(value["project"])) return fail("project");
  if (typeof value["environment"] !== "string" || !ENVIRONMENT_RE.test(value["environment"])) return fail("environment");
  const flags = value["flags"];
  if (!isRecord(flags)) return fail("flags");
  for (const [name, state] of Object.entries(flags)) {
    if (!FLAG_RE.test(name)) return fail(`flag name "${name}"`);
    const problems = stateProblems(state);
    if (problems.length > 0) return fail(`state of "${name}": ${problems.join("; ")}`);
  }
  return value as unknown as RulesDocument;
}
