import type { CheckFile } from "./parse.js";
export interface SetOptions {
    /** File name such as "stock.yaml", used for the project check and messages. */
    name: string;
    project: string;
    env: string;
    flag: string;
    enabled?: boolean | undefined;
    rollout?: number | undefined;
    /** Multivariate flags: the variant served (replaces a `split`). */
    serve?: string | undefined;
    /** Multivariate flags: weights per variant, summing to 100 (replaces a `serve`). */
    split?: Record<string, number> | undefined;
    /** Multivariate flags: the whole `targets` map (variant to keys and `@segment` references); `{}` removes it. */
    targets?: Record<string, string[]> | undefined;
}
/** A multivariate state as written in a flags file. */
export interface MultivariateStateInput {
    enabled: boolean;
    serve?: string | undefined;
    split?: Record<string, number> | undefined;
    targets?: Record<string, string[]> | undefined;
}
/** The canonical flow text of a multivariate state: `{ enabled: true, split: { a: 50, b: 50 }, targets: { a: ["k"] } }`. */
export declare function multivariateStateText(state: MultivariateStateInput): string;
/** Changes `enabled`, `rollout` (boolean flags), `serve`, `split` and `targets` (multivariate flags) of one flag and environment, and re-validates the result. */
export declare function setFlagWith(check: CheckFile, text: string, opts: SetOptions): string;
export interface FlagState {
    enabled: boolean;
    /** Integer 0 to 100; omitted means 100. Boolean flags only. */
    rollout?: number | undefined;
    /** Multivariate flags only. */
    serve?: string | undefined;
    split?: Record<string, number> | undefined;
    targets?: Record<string, string[]> | undefined;
}
export interface CreateFlagOptions {
    name: string;
    project: string;
    flag: string;
    description: string;
    /** Written after the description when given. `expires` needs `temporary`. */
    lifetime?: "temporary" | "permanent" | undefined;
    expires?: string | undefined;
    /** A string or number flag (0.9); JSON flags are written in YAML. Needs `variants` and `off`. */
    type?: "string" | "number" | undefined;
    variants?: Record<string, string | number> | undefined;
    off?: string | undefined;
    /** Initial state per environment; missing environments are off (and serve `off` on a multivariate flag). */
    states?: Record<string, FlagState> | undefined;
}
/** Adds a flag at the end of `flags:`. */
export declare function createFlagWith(check: CheckFile, text: string, opts: CreateFlagOptions): string;
/** Replaces the description of a flag. */
export declare function describeFlagWith(check: CheckFile, text: string, opts: {
    name: string;
    project: string;
    flag: string;
    description: string;
}): string;
export interface LifecycleOptions {
    name: string;
    project: string;
    flag: string;
    /** Absent leaves the field alone; `null` removes it. */
    lifetime?: "temporary" | "permanent" | null | undefined;
    expires?: string | null | undefined;
}
/**
 * Sets or removes `lifetime` and `expires` of a flag. New fields go right after `description`
 * (`lifetime` before `expires`); existing ones are replaced in place, so comments around them stay.
 */
export declare function setLifecycleWith(check: CheckFile, text: string, opts: LifecycleOptions): string;
/** Removes a flag, with the comment lines directly above it. */
export declare function deleteFlagWith(check: CheckFile, text: string, opts: {
    name: string;
    project: string;
    flag: string;
}): string;
/** Text of a new flags file with no flags yet. */
export declare function renderProjectFile(check: CheckFile, project: string, environments: readonly string[]): string;
