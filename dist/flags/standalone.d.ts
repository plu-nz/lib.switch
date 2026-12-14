/**
 * Flags validation without runtime code generation: the schema validator is generated at build
 * time (scripts/gen-validator.mjs), so it runs where eval and `new Function` are forbidden.
 */
import { CompileError } from "./errors.js";
import type { CreateFlagOptions, LifecycleOptions, SetOptions } from "./edit.js";
import { type CheckFile, type ParseResult } from "./parse.js";
import { type ReplayInput, type ReplayResult } from "./replay.js";
export { CompileError };
export { TOGGLE_MARKER, TOGGLE_WORKFLOW_PATH, flagTargets, isGeneratedToggle, renderToggleWorkflow, toggleRefOf, toggleStatus, } from "./toggle-workflow.js";
export { ReplayConflict, affectedEnvironments, diffOps, type FlagOp } from "./replay.js";
/** Parses and validates flags text with the generated validator. */
export declare function parseFlagsText(text: string): ParseResult;
/** Validates one flags file (schema, cross-checks, file name against project). */
export declare const checkFile: CheckFile;
export declare const setFlag: (text: string, opts: SetOptions) => string;
export declare const createFlag: (text: string, opts: CreateFlagOptions) => string;
export declare const describeFlag: (text: string, opts: {
    name: string;
    project: string;
    flag: string;
    description: string;
}) => string;
export declare const setLifecycle: (text: string, opts: LifecycleOptions) => string;
export declare const deleteFlag: (text: string, opts: {
    name: string;
    project: string;
    flag: string;
}) => string;
export declare const newProjectFile: (project: string, environments: readonly string[]) => string;
export declare const replayFile: (input: ReplayInput) => ReplayResult;
