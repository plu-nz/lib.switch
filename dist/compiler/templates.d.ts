import { ENGINE_REPOSITORY } from "../flags/engine.js";
export { ENGINE_REPOSITORY };
export declare const WORKFLOW_PATH = ".github/workflows";
/** Same compatibility date and pins as the reference instance. */
export declare const COMPATIBILITY_DATE = "2026-12-07";
export declare const INSTANCE_DEV_DEPENDENCIES: Readonly<Record<string, string>>;
export type InstanceRuntime = "cloudflare" | "node" | "none";
export interface InstanceAnswers {
    /** `cloudflare` (default): a Worker with the panel; `node`: the adopter runs the server; `none`: backends only. */
    runtime?: InstanceRuntime;
    repository: string;
    /** Public origin, `https://host`. */
    address: string;
    workerName: string;
    accountIdVar: string;
    project: string;
    environments: readonly string[];
    /** GitHub user or team for CODEOWNERS, starting with `@`. */
    owner: string;
}
/** Release tarball URL of the engine. */
export declare function tarballUrl(version: string): string;
/** Reusable workflow reference, pinned to the release tag. */
export declare function reusable(file: string, version: string): string;
/** What the generated toggle workflow lists: `<project>/<flag>` options and the environments. */
export interface ToggleOptions {
    flags: readonly string[];
    environments: readonly string[];
}
/** The four caller workflows, keyed by file name. Exported for the workflow policy test. */
export declare function callerWorkflows(version: string, toggle?: ToggleOptions): Record<string, string>;
/** Every file of a new instance, keyed by path relative to the instance root. */
export declare function renderInstance(a: InstanceAnswers, version: string): Record<string, string>;
