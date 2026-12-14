/**
 * Multivariate flags in flags files (0.9): the flag-level checks (`type`, `variants`, `off`), the
 * per-environment checks, and the expansion of a state's `targets` into the snapshot form.
 * Runtime-neutral.
 */
import { type MultivariateState } from "../contract.js";
import { type Segments } from "./segments.js";
/** The type of a flag body: `boolean` when `type` is absent. */
export declare function flagTypeOf(body: Record<string, unknown>): string;
/** True when the body declares a string, number or json flag. */
export declare function isMultivariateFlag(body: Record<string, unknown>): boolean;
/**
 * Expands the `targets` of a raw state (segment references to keys) and returns the state in
 * snapshot form, not yet normalized, together with the problems of the expansion.
 */
export declare function expandTargets(state: Record<string, unknown>, segments: Segments | undefined): {
    state: Record<string, unknown>;
    problems: string[];
    segments: string[];
};
/**
 * Problems of one multivariate flag body, as `<path>: <message>` lines: the definition once, then
 * every environment state (`environments` are the names the file lists).
 */
export declare function multivariateFlagProblems(name: string, body: Record<string, unknown>, environments: readonly string[], segments: Segments | undefined): string[];
/** Problems of the boolean-only members on a boolean flag: `variants`, `off`, and `serve`, `split`, `targets` in a state. */
export declare function booleanFlagProblems(name: string, body: Record<string, unknown>, environments: readonly string[]): string[];
/** Total compact size of all variant values in a file, in bytes. */
export declare function variantBytes(flags: Record<string, Record<string, unknown>>): number;
export declare function projectSizeProblems(flags: Record<string, Record<string, unknown>>): string[];
/** The state of one environment of a valid multivariate flag, in snapshot form (normalized, keys expanded). */
export declare function buildMultivariateState(body: Record<string, unknown>, state: Record<string, unknown>, segments: Segments | undefined): MultivariateState;
