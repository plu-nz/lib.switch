/**
 * Flags validation without runtime code generation: the schema validator is generated at build
 * time (scripts/gen-validator.mjs), so it runs where eval and `new Function` are forbidden.
 */
import { CompileError } from "./errors.js";
import { createFlagWith, deleteFlagWith, describeFlagWith, renderProjectFile, setFlagWith, setLifecycleWith } from "./edit.js";
import type { CreateFlagOptions, LifecycleOptions, SetOptions } from "./edit.js";
import { checkFileWith, parseFlagsTextWith, type CheckFile, type ParseResult, type SchemaValidator } from "./parse.js";
import { replayWith, type ReplayInput, type ReplayResult } from "./replay.js";
import { validate } from "./validator.generated.js";
export { CompileError };
export {
  TOGGLE_MARKER,
  TOGGLE_WORKFLOW_PATH,
  flagTargets,
  isGeneratedToggle,
  renderToggleWorkflow,
  toggleRefOf,
  toggleStatus,
} from "./toggle-workflow.js";
export { ReplayConflict, affectedEnvironments, diffOps, type FlagOp } from "./replay.js";
const validator = validate as unknown as SchemaValidator;
/** Parses and validates flags text with the generated validator. */
export function parseFlagsText(text: string): ParseResult {
  return parseFlagsTextWith(validator, text);
}
/** Validates one flags file (schema, cross-checks, file name against project). */
export const checkFile: CheckFile = (file) => checkFileWith(parseFlagsText, file);
export const setFlag = (text: string, opts: SetOptions): string => setFlagWith(checkFile, text, opts);
export const createFlag = (text: string, opts: CreateFlagOptions): string => createFlagWith(checkFile, text, opts);
export const describeFlag = (
  text: string,
  opts: { name: string; project: string; flag: string; description: string },
): string => describeFlagWith(checkFile, text, opts);
export const setLifecycle = (text: string, opts: LifecycleOptions): string => setLifecycleWith(checkFile, text, opts);
export const deleteFlag = (text: string, opts: { name: string; project: string; flag: string }): string =>
  deleteFlagWith(checkFile, text, opts);
export const newProjectFile = (project: string, environments: readonly string[]): string =>
  renderProjectFile(checkFile, project, environments);
export const replayFile = (input: ReplayInput): ReplayResult => replayWith(checkFile, input);
