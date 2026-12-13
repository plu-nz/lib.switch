/**
 * Keeps the generated `.github/workflows/toggle.yml` in step with the flags: the panel rewrites it in the
 * same commit as a change that adds or removes a flag or a project. It never creates the file and never
 * touches one without the generated marker.
 */
import { FLAGS_DIR, type InstanceData } from "../../contract.js";
import { checkFile, flagTargets, isGeneratedToggle, toggleRefOf, toggleStatus, TOGGLE_WORKFLOW_PATH } from "../../flags/standalone.js";
import type { RepoApi } from "./github.js";

export interface FileWrite {
  path: string;
  text: string;
}

/** Every `<project>/<flag>` at `ref`, with `overrides` (path to text) standing in for the files at that ref. */
export async function flagsAt(api: RepoApi, ref: string, overrides: ReadonlyMap<string, string>): Promise<string[] | undefined> {
  const paths = new Set<string>(overrides.keys());
  for (const f of await api.list(FLAGS_DIR, ref)) if (f.name.endsWith(".yaml")) paths.add(`${FLAGS_DIR}/${f.name}`);
  const parsed: { project: string; flags: Record<string, unknown> }[] = [];
  for (const path of [...paths].sort()) {
    const text = overrides.get(path) ?? (await api.read(path, ref))?.text;
    if (text === undefined) continue;
    const checked = checkFile({ name: path.slice(FLAGS_DIR.length + 1), text });
    if (!checked.data) return undefined;
    parsed.push(checked.data);
  }
  return flagTargets(parsed);
}

/**
 * The write that brings the toggle workflow at `ref` in line with the flags (`overrides` applied), or
 * undefined when there is nothing to write: no file, a customized file, no release pin, or already current.
 * Unreadable flags files also give undefined, so a broken file never produces a wrong list.
 */
export async function toggleWorkflowWrite(
  api: RepoApi,
  instance: InstanceData,
  ref: string,
  overrides: ReadonlyMap<string, string>,
): Promise<FileWrite | undefined> {
  const existing = await api.read(TOGGLE_WORKFLOW_PATH, ref);
  if (!existing || !isGeneratedToggle(existing.text) || toggleRefOf(existing.text) === undefined) return undefined;
  const flags = await flagsAt(api, ref, overrides);
  if (!flags) return undefined;
  const next = toggleStatus(existing.text, { flags, environments: Object.keys(instance.environments) }, "v0.0.0");
  return next.status === "stale" ? { path: TOGGLE_WORKFLOW_PATH, text: next.text } : undefined;
}
