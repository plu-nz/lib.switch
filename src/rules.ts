/**
 * The rules document that backends read, and the validation shared by snapshot and rules parsing.
 * Runtime-neutral: no Node APIs.
 */
import {
  ENVIRONMENT_RE,
  FLAG_RE,
  LIST_KEY_RE,
  MAX_JSON_VARIANT_BYTES,
  MAX_LIST_KEYS,
  MAX_STRING_VARIANT_LENGTH,
  MAX_VARIANTS,
  MIN_VARIANTS,
  MULTIVARIATE_TYPES,
  PROJECT_RE,
  REVISION_RE,
  RULES_SCHEMA_VERSION,
  VARIANT_RE,
  type FlagState,
  type MultivariateState,
  type RulesDocument,
  type RulesFlag,
  type Snapshot,
} from "./contract.js";

export function isRecord(value: unknown): value is Record<string, unknown> {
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

/** True for a state of a multivariate flag: it carries a `type` member. */
export function isMultivariate(state: unknown): state is MultivariateState {
  return isRecord(state) && Object.hasOwn(state, "type");
}

const encoder = new TextEncoder();

/** Compact UTF-8 size of a JSON value in bytes. */
export function jsonBytes(value: unknown): number {
  return encoder.encode(JSON.stringify(value)).length;
}

/** A copy of a JSON value with the keys of every object sorted (code unit order), as written to snapshots and bodies. */
export function sortedJson<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => sortedJson(v)) as T;
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value).sort()) out[k] = sortedJson(value[k]);
    return out as T;
  }
  return value;
}

/** Problems of the value of one variant against the flag type. Empty when valid. */
export function variantValueProblems(type: string, name: string, value: unknown): string[] {
  if (type === "string") {
    if (typeof value !== "string") return [`variant "${name}" must be a string`];
    if ([...value].length > MAX_STRING_VARIANT_LENGTH) return [`variant "${name}" is longer than ${MAX_STRING_VARIANT_LENGTH} characters`];
    return [];
  }
  if (type === "number") {
    if (typeof value !== "number") return [`variant "${name}" must be a number`];
    if (!Number.isFinite(value)) return [`variant "${name}" must be a finite number`];
    return [];
  }
  if (!isRecord(value) && !Array.isArray(value)) return [`variant "${name}" must be a JSON object or array`];
  if (jsonBytes(value) > MAX_JSON_VARIANT_BYTES) return [`variant "${name}" is larger than ${MAX_JSON_VARIANT_BYTES} bytes in compact form`];
  return [];
}

const MULTIVARIATE_MEMBERS = ["type", "variants", "off", "enabled", "serve", "split", "targets"];

/** Problems of a flag's `variants` and `off` for `type` (a multivariate type): count, names, values by type, `off`. */
export function definitionProblems(type: string, variants: unknown, off: unknown): string[] {
  const problems: string[] = [];
  const names: string[] = [];
  if (!isRecord(variants)) problems.push("variants must be an object");
  else {
    names.push(...Object.keys(variants));
    if (names.length < MIN_VARIANTS || names.length > MAX_VARIANTS) {
      problems.push(`variants must hold ${MIN_VARIANTS} to ${MAX_VARIANTS} entries (found ${names.length})`);
    }
    for (const name of names) {
      if (!VARIANT_RE.test(name)) problems.push(`variant name "${name}" must match ${VARIANT_RE.source}`);
      problems.push(...variantValueProblems(type, name, variants[name]));
    }
  }
  if (typeof off !== "string") problems.push("off is required and names a variant");
  else if (!names.includes(off)) problems.push(`off "${off}" is not a variant`);
  return problems;
}

/**
 * Problems of the per-environment part of a multivariate state (`enabled`, `serve`, `split`,
 * `targets`, and members that belong to boolean flags), given the variant `names` of the flag.
 */
export function stateRuleProblems(state: Record<string, unknown>, names: readonly string[]): string[] {
  const problems: string[] = [];
  for (const member of Object.keys(state)) {
    if (["rollout", "allow", "deny"].includes(member)) problems.push(`a multivariate state cannot have ${member}; use serve, split or targets`);
    else if (!MULTIVARIATE_MEMBERS.includes(member)) problems.push(`unknown member "${member}"`);
  }
  if (typeof state["enabled"] !== "boolean") problems.push("enabled must be a boolean");
  const serve = state["serve"];
  const split = state["split"];
  if (serve !== undefined) {
    if (typeof serve !== "string") problems.push("serve must name a variant");
    else if (!names.includes(serve)) problems.push(`serve "${serve}" is not a variant`);
  }
  if (serve !== undefined && split !== undefined) problems.push("a state cannot have both serve and split");
  if (state["enabled"] === true && serve === undefined && split === undefined) problems.push("an enabled state needs serve or split");
  if (split !== undefined) {
    if (!isRecord(split)) problems.push("split must map variant names to weights");
    else {
      let sum = 0;
      for (const [name, weight] of Object.entries(split)) {
        if (!names.includes(name)) problems.push(`split names "${name}", which is not a variant`);
        if (!Number.isInteger(weight) || (weight as number) < 0 || (weight as number) > 100) {
          problems.push(`split weight of "${name}" must be an integer from 0 to 100`);
        } else sum += weight as number;
      }
      if (sum !== 100) problems.push(`split weights must sum to 100 (found ${sum})`);
    }
  }
  const targets = state["targets"];
  if (targets !== undefined) {
    if (!isRecord(targets)) problems.push("targets must map variant names to key lists");
    else {
      const owner = new Map<string, string>();
      for (const [name, keys] of Object.entries(targets)) {
        if (!names.includes(name)) problems.push(`targets names "${name}", which is not a variant`);
        const listed = listProblems(`targets.${name}`, keys);
        problems.push(...listed);
        if (listed.length > 0) continue;
        for (const key of keys as string[]) {
          const other = owner.get(key);
          if (other !== undefined && other !== name) problems.push(`a key is targeted at both "${other}" and "${name}"`);
          else owner.set(key, name);
        }
      }
      if (owner.size > MAX_LIST_KEYS) problems.push(`targets hold more than ${MAX_LIST_KEYS} keys`);
    }
  }
  return problems;
}

/**
 * Problems of a multivariate state in snapshot form (keys already expanded), or an empty array: a
 * known type, 2 to 20 variants named and valued by type, `off`, `serve`, `split` and `targets` that
 * name variants, weights summing to 100, and no key in two targets.
 */
export function multivariateProblems(state: unknown): string[] {
  if (!isRecord(state)) return ["not a valid multivariate state"];
  const type = state["type"];
  if (typeof type !== "string" || !MULTIVARIATE_TYPES.includes(type)) return [`type must be one of ${MULTIVARIATE_TYPES.join(", ")}`];
  const variants = state["variants"];
  const names = isRecord(variants) ? Object.keys(variants) : [];
  return [...definitionProblems(type, variants, state["off"]), ...stateRuleProblems(state, names)];
}

/** The multivariate state as written to snapshots and rules: members in contract order, every map sorted, empty targets left out. */
export function normalizeMultivariate(state: MultivariateState): MultivariateState {
  const out: MultivariateState = {
    type: state.type,
    variants: sortedJson(state.variants),
    off: state.off,
    enabled: state.enabled,
  };
  if (state.serve !== undefined) out.serve = state.serve;
  if (state.split !== undefined) out.split = sortedJson(state.split);
  const targets: Record<string, string[]> = {};
  for (const name of Object.keys(state.targets ?? {}).sort()) {
    const keys = state.targets?.[name] ?? [];
    if (keys.length > 0) targets[name] = [...keys].sort();
  }
  if (Object.keys(targets).length > 0) out.targets = targets;
  return out;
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
  const variants: Record<string, MultivariateState> = {};
  for (const name of Object.keys(flags).sort()) {
    const state = flags[name];
    if (isMultivariate(state)) variants[name] = normalizeMultivariate(state);
    else out[name] = normalizeState(state as FlagState);
  }
  const doc: RulesDocument = { schemaVersion: RULES_SCHEMA_VERSION, revision: snapshot.revision, project, environment, flags: out };
  if (Object.keys(variants).length > 0) doc.multivariate = variants;
  return doc;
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
  const variants = value["multivariate"];
  if (variants !== undefined) {
    if (!isRecord(variants)) return fail("multivariate");
    for (const [name, state] of Object.entries(variants)) {
      if (!FLAG_RE.test(name)) return fail(`flag name "${name}"`);
      if (Object.hasOwn(flags, name)) return fail(`"${name}" is in both flags and multivariate`);
      const problems = multivariateProblems(state);
      if (problems.length > 0) return fail(`state of "${name}": ${problems.join("; ")}`);
    }
  }
  return value as unknown as RulesDocument;
}
