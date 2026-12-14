import type { CheckFile, FlagsFile } from "./parse.js";
/** One flag-level change a pull request makes. */
export type FlagOp = {
    type: "add";
    flag: string;
} | {
    type: "delete";
    flag: string;
} | {
    type: "describe";
    flag: string;
    description: string;
} | {
    type: "lifecycle";
    flag: string;
    lifetime: "temporary" | "permanent" | null;
    expires: string | null;
} | {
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
export declare class ReplayConflict extends Error {
    readonly flag: string | undefined;
    readonly environment: string | undefined;
    readonly reason: string;
    constructor(flag: string | undefined, environment: string | undefined, reason: string);
}
/** The operations that turn `base` into `head`. Throws `CompileError` for changes the replay does not cover. */
export declare function diffOps(base: FlagsFile, head: FlagsFile): FlagOp[];
/** Environments in which the operations change a flag state, in the order of the file. */
export declare function affectedEnvironments(file: FlagsFile, ops: readonly FlagOp[]): string[];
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
/** Applies the pull request's operations to the current text of `main`. Throws `ReplayConflict` or `CompileError`. */
export declare function replayWith(check: CheckFile, input: ReplayInput): ReplayResult;
