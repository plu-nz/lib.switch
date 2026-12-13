import { type ToggleStatus } from "../flags/toggle-workflow.js";
import { type SourceFile } from "./compile.js";
export interface ToggleInspection {
    status: ToggleStatus;
    /** What `toggle.yml` would contain now (the existing text when the file is customized). */
    text: string;
    path: string;
}
/**
 * Compares `.github/workflows/toggle.yml` of the instance at `root` with what its flags and
 * `switch.config.yaml` would generate. Throws `CompileError` when the flags or the config are invalid.
 */
export declare function inspectToggle(root: string, files: readonly SourceFile[], fallbackVersion: string): ToggleInspection;
export declare function writeToggle(inspection: ToggleInspection): void;
