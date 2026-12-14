import type { CheckFile } from "./parse.js";
export interface SetOptions {
    /** File name such as "stock.yaml", used for the project check and messages. */
    name: string;
    project: string;
    env: string;
    flag: string;
    enabled?: boolean | undefined;
    rollout?: number | undefined;
}
/** Changes `enabled` and/or `rollout` for one flag and environment, and re-validates the result. */
export declare function setFlagWith(check: CheckFile, text: string, opts: SetOptions): string;
export interface FlagState {
    enabled: boolean;
    /** Integer 0 to 100; omitted means 100. */
    rollout?: number | undefined;
}
export interface CreateFlagOptions {
    name: string;
    project: string;
    flag: string;
    description: string;
    /** Written after the description when given. `expires` needs `temporary`. */
    lifetime?: "temporary" | "permanent" | undefined;
    expires?: string | undefined;
    /** Initial state per environment; missing environments are off. */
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
