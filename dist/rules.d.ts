/**
 * The rules document that backends read, and the validation shared by snapshot and rules parsing.
 * Runtime-neutral: no Node APIs.
 */
import { type FlagState, type RulesDocument, type RulesFlag, type Snapshot } from "./contract.js";
/** Problems of one key list (an array of unique rollout keys without `@`, at most 500). Empty when valid. */
export declare function listProblems(name: string, value: unknown): string[];
/** Problems of a state (`enabled`, `rollout`, optional `allow` and `deny`), or an empty array. */
export declare function stateProblems(state: unknown): string[];
/** The state as written to snapshots and rules: lists only when non-empty, sorted. */
export declare function normalizeState(state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">): RulesFlag;
/** The rules document of one project and environment of a snapshot. Throws when it does not exist. */
export declare function buildRules(snapshot: Snapshot, project: string, environment: string): RulesDocument;
/** Exact text of a rules document: compact JSON, fixed key order, flags sorted by name. */
export declare function serializeRules(rules: RulesDocument): string;
/** Throws unless `value` is a valid rules document (version 1); returns it typed. */
export declare function parseRules(value: unknown): RulesDocument;
