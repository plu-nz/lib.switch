/** First line of a generated file. Without it Switch never touches the file. */
export declare const TOGGLE_MARKER = "# switch:generated toggle-workflow";
/** Path of the file inside an instance repository. */
export declare const TOGGLE_WORKFLOW_PATH = ".github/workflows/toggle.yml";
/** Shown as the only flag option while the repository has no flags; the reusable workflow rejects it. */
export declare const NO_FLAGS_OPTION = "(no flags)";
export interface ToggleWorkflowInput {
    /** Release tag the reusable workflows are pinned to, `v0.6.0`. */
    ref: string;
    /** `<project>/<flag>` for every flag of the repository; sorted and de-duplicated here. */
    flags: readonly string[];
    /** Environment names in the order of `switch.config.yaml`. */
    environments: readonly string[];
}
export declare function isGeneratedToggle(text: string): boolean;
/** The release tag a toggle workflow is pinned to, or undefined when it has none that looks like one. */
export declare function toggleRefOf(text: string): string | undefined;
/** `<project>/<flag>` for each flag of each project, from parsed flags files. */
export declare function flagTargets(files: readonly {
    project: string;
    flags: Readonly<Record<string, unknown>>;
}[]): string[];
/** Deterministic text of the generated toggle workflow. */
export declare function renderToggleWorkflow(input: ToggleWorkflowInput): string;
export type ToggleStatus = "missing" | "custom" | "current" | "stale";
/** Compares an existing file with what would be generated now, keeping the file's own release pin. */
export declare function toggleStatus(existing: string | undefined, input: Omit<ToggleWorkflowInput, "ref">, fallbackRef: string): {
    status: ToggleStatus;
    text: string;
};
