import { type Snapshot } from "../contract.js";
import { type FlagsFile } from "./validate.js";
export interface SourceFile {
    /** File name such as "stock.yaml". */
    name: string;
    text: string;
}
export declare class CompileError extends Error {
    readonly problems: string[];
    constructor(problems: string[]);
}
export declare function isRevision(value: string): boolean;
/**
 * Revision precedence: explicit flag, then GITHUB_SHA, then `git rev-parse HEAD`,
 * then "local". An invalid explicit revision is an error; an invalid value from
 * the environment or git is skipped.
 */
export declare function resolveRevision(sources: {
    flag?: string | undefined;
    githubSha?: string | undefined;
    git: () => string | undefined;
}): string;
/** Validates one file and checks its name against the project. Returns problems prefixed with the file name. */
export declare function checkFile(file: SourceFile): {
    data?: FlagsFile;
    problems: string[];
};
/** Validates every file and returns all problems, or the parsed files. */
export declare function checkFiles(files: readonly SourceFile[]): {
    data: FlagsFile[];
    problems: string[];
};
export declare function buildSnapshot(files: readonly FlagsFile[], revision: string): Snapshot;
/** Compact, deterministic JSON text of a snapshot. */
export declare function serializeSnapshot(snapshot: Snapshot): string;
export declare function compileFiles(files: readonly SourceFile[], revision: string): Snapshot;
