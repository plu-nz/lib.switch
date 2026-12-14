/**
 * The rules document that backends read, and the validation shared by snapshot and rules parsing.
 * Runtime-neutral: no Node APIs.
 */
import { type FlagState, type MultivariateState, type RulesDocument, type RulesFlag, type Snapshot } from "./contract.js";
export declare function isRecord(value: unknown): value is Record<string, unknown>;
/** Problems of one key list (an array of unique rollout keys without `@`, at most 500). Empty when valid. */
export declare function listProblems(name: string, value: unknown): string[];
/** Problems of a state (`enabled`, `rollout`, optional `allow` and `deny`), or an empty array. */
export declare function stateProblems(state: unknown): string[];
/** True for a state of a multivariate flag: it carries a `type` member. */
export declare function isMultivariate(state: unknown): state is MultivariateState;
/** Compact UTF-8 size of a JSON value in bytes. */
export declare function jsonBytes(value: unknown): number;
/** A copy of a JSON value with the keys of every object sorted (code unit order), as written to snapshots and bodies. */
export declare function sortedJson<T>(value: T): T;
/** Problems of the value of one variant against the flag type. Empty when valid. */
export declare function variantValueProblems(type: string, name: string, value: unknown): string[];
/** Problems of a flag's `variants` and `off` for `type` (a multivariate type): count, names, values by type, `off`. */
export declare function definitionProblems(type: string, variants: unknown, off: unknown): string[];
/**
 * Problems of the per-environment part of a multivariate state (`enabled`, `serve`, `split`,
 * `targets`, and members that belong to boolean flags), given the variant `names` of the flag.
 */
export declare function stateRuleProblems(state: Record<string, unknown>, names: readonly string[]): string[];
/**
 * Problems of a multivariate state in snapshot form (keys already expanded), or an empty array: a
 * known type, 2 to 20 variants named and valued by type, `off`, `serve`, `split` and `targets` that
 * name variants, weights summing to 100, and no key in two targets.
 */
export declare function multivariateProblems(state: unknown): string[];
/** The multivariate state as written to snapshots and rules: members in contract order, every map sorted, empty targets left out. */
export declare function normalizeMultivariate(state: MultivariateState): MultivariateState;
/** The state as written to snapshots and rules: lists only when non-empty, sorted. */
export declare function normalizeState(state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">): RulesFlag;
/** The rules document of one project and environment of a snapshot. Throws when it does not exist. */
export declare function buildRules(snapshot: Snapshot, project: string, environment: string): RulesDocument;
/** Exact text of a rules document: compact JSON, fixed key order, flags sorted by name. */
export declare function serializeRules(rules: RulesDocument): string;
/** Throws unless `value` is a valid rules document (version 1); returns it typed. */
export declare function parseRules(value: unknown): RulesDocument;
