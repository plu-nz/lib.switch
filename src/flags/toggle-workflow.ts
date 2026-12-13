/**
 * The generated `.github/workflows/toggle.yml` of an instance: a manual workflow whose `flag` and
 * `environment` inputs are dropdowns. GitHub fixes the options of a `choice` input in the YAML, so the
 * file is rewritten whenever the flags change: by `switch workflows toggle --write`, and by the panel
 * in the same commit as a flag change. Runtime-neutral: the CLI and the panel server share it.
 */
import { ENGINE_REPOSITORY } from "./engine.js";

/** First line of a generated file. Without it Switch never touches the file. */
export const TOGGLE_MARKER = "# switch:generated toggle-workflow";
/** Path of the file inside an instance repository. */
export const TOGGLE_WORKFLOW_PATH = ".github/workflows/toggle.yml";
/** Shown as the only flag option while the repository has no flags; the reusable workflow rejects it. */
export const NO_FLAGS_OPTION = "(no flags)";

const REF_RE = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const TOGGLE_REF_RE = /instance-toggle\.yml@(\S+)/;

export interface ToggleWorkflowInput {
  /** Release tag the reusable workflows are pinned to, `v0.6.0`. */
  ref: string;
  /** `<project>/<flag>` for every flag of the repository; sorted and de-duplicated here. */
  flags: readonly string[];
  /** Environment names in the order of `switch.config.yaml`. */
  environments: readonly string[];
}

export function isGeneratedToggle(text: string): boolean {
  return text === TOGGLE_MARKER || text.startsWith(`${TOGGLE_MARKER}\n`);
}

/** The release tag a toggle workflow is pinned to, or undefined when it has none that looks like one. */
export function toggleRefOf(text: string): string | undefined {
  const ref = TOGGLE_REF_RE.exec(text)?.[1];
  return ref !== undefined && REF_RE.test(ref) ? ref : undefined;
}

/** `<project>/<flag>` for each flag of each project, from parsed flags files. */
export function flagTargets(files: readonly { project: string; flags: Readonly<Record<string, unknown>> }[]): string[] {
  return files.flatMap((f) => Object.keys(f.flags).map((flag) => `${f.project}/${flag}`));
}

function options(values: readonly string[]): string {
  return values.map((v) => `          - ${v.startsWith("(") ? `'${v}'` : v}\n`).join("");
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

/** Deterministic text of the generated toggle workflow. */
export function renderToggleWorkflow(input: ToggleWorkflowInput): string {
  if (!REF_RE.test(input.ref)) throw new Error(`invalid release tag "${input.ref}"`);
  const flags = unique(input.flags).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const reusable = (file: string): string => `${ENGINE_REPOSITORY}/.github/workflows/${file}@${input.ref}`;
  return `${TOGGLE_MARKER}
# Written by Switch: the flag and environment lists below are rewritten when flags change, by
# \`switch workflows toggle --write\` and by the panel. Remove the first line to take this file over;
# Switch then leaves it alone.
name: Toggle flag
on:
  workflow_dispatch:
    inputs:
      flag:
        description: Flag (project/flag)
        type: choice
        options:
${options(flags.length > 0 ? flags : [NO_FLAGS_OPTION])}        required: true
      environment:
        description: Environment
        type: choice
        options:
${options(unique(input.environments))}        required: true
      enabled:
        description: Set the flag on or off, or leave it unchanged
        type: choice
        options: [unchanged, 'true', 'false']
        default: unchanged
        required: true
      rollout:
        description: Rollout percentage, 0 to 100. Leave empty to keep the current rollout.
        type: number
        required: false
permissions:
  contents: read
jobs:
  toggle:
    permissions:
      contents: write
    uses: ${reusable("instance-toggle.yml")}
    with:
      target: \${{ inputs.flag }}
      environment: \${{ inputs.environment }}
      enabled: \${{ inputs.enabled }}
      rollout: \${{ format('{0}', inputs.rollout) }}
  publish:
    needs: toggle
    permissions:
      contents: write
    uses: ${reusable("instance-publish.yml")}
    with:
      ref: \${{ needs.toggle.outputs.sha }}
  deploy:
    needs: [toggle, publish]
    permissions:
      contents: read
    uses: ${reusable("instance-deploy.yml")}
    with:
      ref: \${{ needs.toggle.outputs.sha }}
    secrets:
      CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}
`;
}

export type ToggleStatus = "missing" | "custom" | "current" | "stale";

/** Compares an existing file with what would be generated now, keeping the file's own release pin. */
export function toggleStatus(
  existing: string | undefined,
  input: Omit<ToggleWorkflowInput, "ref">,
  fallbackRef: string,
): { status: ToggleStatus; text: string } {
  if (existing !== undefined && !isGeneratedToggle(existing)) {
    return { status: "custom", text: existing };
  }
  const ref = (existing === undefined ? undefined : toggleRefOf(existing)) ?? fallbackRef;
  const text = renderToggleWorkflow({ ...input, ref });
  if (existing === undefined) return { status: "missing", text };
  return { status: text === existing ? "current" : "stale", text };
}
