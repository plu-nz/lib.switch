/**
 * Multivariate flags in flags files (0.9): the flag-level checks (`type`, `variants`, `off`), the
 * per-environment checks, and the expansion of a state's `targets` into the snapshot form.
 * Runtime-neutral.
 */
import { MAX_VARIANT_BYTES_PER_PROJECT, MULTIVARIATE_TYPES, type MultivariateState } from "../contract.js";
import { definitionProblems, isRecord, jsonBytes, normalizeMultivariate, stateRuleProblems } from "../rules.js";
import { expandList, type Segments } from "./segments.js";

/** The type of a flag body: `boolean` when `type` is absent. */
export function flagTypeOf(body: Record<string, unknown>): string {
  return typeof body["type"] === "string" ? body["type"] : "boolean";
}

/** True when the body declares a string, number or json flag. */
export function isMultivariateFlag(body: Record<string, unknown>): boolean {
  return MULTIVARIATE_TYPES.includes(flagTypeOf(body));
}

/**
 * Expands the `targets` of a raw state (segment references to keys) and returns the state in
 * snapshot form, not yet normalized, together with the problems of the expansion.
 */
export function expandTargets(
  state: Record<string, unknown>,
  segments: Segments | undefined,
): { state: Record<string, unknown>; problems: string[]; segments: string[] } {
  const targets = state["targets"];
  if (!isRecord(targets)) return { state, problems: [], segments: [] };
  const expanded: Record<string, string[]> = {};
  const problems: string[] = [];
  const referenced = new Set<string>();
  for (const [name, items] of Object.entries(targets)) {
    if (!Array.isArray(items)) continue;
    const list = expandList(`targets.${name}`, items as string[], segments);
    problems.push(...list.problems);
    expanded[name] = list.keys;
    for (const s of list.segments) referenced.add(s);
  }
  return { state: { ...state, targets: expanded }, problems, segments: [...referenced].sort() };
}

/**
 * Problems of one multivariate flag body, as `<path>: <message>` lines: the definition once, then
 * every environment state (`environments` are the names the file lists).
 */
export function multivariateFlagProblems(
  name: string,
  body: Record<string, unknown>,
  environments: readonly string[],
  segments: Segments | undefined,
): string[] {
  const problems: string[] = [];
  const type = flagTypeOf(body);
  const variants = body["variants"];
  for (const p of definitionProblems(type, variants, body["off"])) problems.push(`/flags/${name}: ${p}`);
  const names = isRecord(variants) ? Object.keys(variants) : [];
  for (const env of environments) {
    const state = body[env];
    if (!isRecord(state)) continue;
    const expanded = expandTargets(state, segments);
    for (const p of expanded.problems) problems.push(`/flags/${name}/${env}: ${p}`);
    if (expanded.problems.length === 0) {
      for (const p of stateRuleProblems(expanded.state, names)) problems.push(`/flags/${name}/${env}: ${p}`);
    }
  }
  return problems;
}

/** Problems of the boolean-only members on a boolean flag: `variants`, `off`, and `serve`, `split`, `targets` in a state. */
export function booleanFlagProblems(name: string, body: Record<string, unknown>, environments: readonly string[]): string[] {
  const problems: string[] = [];
  for (const field of ["variants", "off"]) {
    if (body[field] !== undefined) problems.push(`/flags/${name}: "${field}" is allowed only on string, number and json flags (set type)`);
  }
  for (const env of environments) {
    const state = body[env];
    if (!isRecord(state)) continue;
    for (const field of ["serve", "split", "targets"]) {
      if (state[field] !== undefined) problems.push(`/flags/${name}/${env}: "${field}" is allowed only on string, number and json flags (set type)`);
    }
  }
  return problems;
}

/** Total compact size of all variant values in a file, in bytes. */
export function variantBytes(flags: Record<string, Record<string, unknown>>): number {
  let total = 0;
  for (const body of Object.values(flags)) {
    if (!isMultivariateFlag(body) || !isRecord(body["variants"])) continue;
    for (const value of Object.values(body["variants"])) total += jsonBytes(value);
  }
  return total;
}

export function projectSizeProblems(flags: Record<string, Record<string, unknown>>): string[] {
  const total = variantBytes(flags);
  return total > MAX_VARIANT_BYTES_PER_PROJECT
    ? [`/flags: variant values total ${total} bytes, over the ${MAX_VARIANT_BYTES_PER_PROJECT} byte limit of a project file`]
    : [];
}

/** The state of one environment of a valid multivariate flag, in snapshot form (normalized, keys expanded). */
export function buildMultivariateState(
  body: Record<string, unknown>,
  state: Record<string, unknown>,
  segments: Segments | undefined,
): MultivariateState {
  const { state: expanded } = expandTargets(state, segments);
  return normalizeMultivariate({
    type: flagTypeOf(body) as MultivariateState["type"],
    variants: body["variants"] as MultivariateState["variants"],
    off: body["off"] as string,
    enabled: expanded["enabled"] as boolean,
    ...(expanded["serve"] !== undefined ? { serve: expanded["serve"] as string } : {}),
    ...(expanded["split"] !== undefined ? { split: expanded["split"] as Record<string, number> } : {}),
    ...(expanded["targets"] !== undefined ? { targets: expanded["targets"] as Record<string, string[]> } : {}),
  });
}
