/**
 * Keeps the generated `.github/workflows/toggle.yml` in step with the flags: the panel rewrites it in the
 * same commit as a change that adds or removes a flag or a project. It never creates the file and never
 * touches one without the generated marker.
 */
import { type InstanceData } from "../../contract.js";
import type { RepoApi } from "./github.js";
export interface FileWrite {
    path: string;
    text: string;
}
/** Every `<project>/<flag>` at `ref`, with `overrides` (path to text) standing in for the files at that ref. */
export declare function flagsAt(api: RepoApi, ref: string, overrides: ReadonlyMap<string, string>): Promise<string[] | undefined>;
/**
 * The write that brings the toggle workflow at `ref` in line with the flags (`overrides` applied), or
 * undefined when there is nothing to write: no file, a customized file, no release pin, or already current.
 * Unreadable flags files also give undefined, so a broken file never produces a wrong list.
 */
export declare function toggleWorkflowWrite(api: RepoApi, instance: InstanceData, ref: string, overrides: ReadonlyMap<string, string>): Promise<FileWrite | undefined>;
