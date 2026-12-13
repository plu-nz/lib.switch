/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CONFIG_FILE } from "../contract.js";
import {
  TOGGLE_WORKFLOW_PATH,
  flagTargets,
  toggleStatus,
  type ToggleStatus,
} from "../flags/toggle-workflow.js";
import { CompileError, checkFiles, type SourceFile } from "./compile.js";
import { parseConfigText } from "./config.js";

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
export function inspectToggle(root: string, files: readonly SourceFile[], fallbackVersion: string): ToggleInspection {
  const configPath = join(root, CONFIG_FILE);
  if (!existsSync(configPath)) throw new CompileError([`${CONFIG_FILE}: not found in ${root}`]);
  const config = parseConfigText(readFileSync(configPath, "utf8"));
  if (!config.data) throw new CompileError(config.problems.map((p) => `${CONFIG_FILE}: ${p}`));
  const checked = checkFiles(files);
  if (checked.problems.length > 0) throw new CompileError(checked.problems);
  const path = join(root, TOGGLE_WORKFLOW_PATH);
  const existing = existsSync(path) ? readFileSync(path, "utf8") : undefined;
  const result = toggleStatus(
    existing,
    { flags: flagTargets(checked.data), environments: Object.keys(config.data.environments) },
    `v${fallbackVersion}`,
  );
  return { ...result, path };
}

export function writeToggle(inspection: ToggleInspection): void {
  mkdirSync(dirname(inspection.path), { recursive: true });
  writeFileSync(inspection.path, inspection.text);
}
