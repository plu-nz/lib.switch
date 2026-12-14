/** Client-side search and filters of the flag list. Pure functions over the panel state. */
import type { PanelFlag, PanelState } from "../../contract.js";
export interface Filters {
  /** Case-insensitive text matched against the flag name and description. */
  query: string;
  /** Project name, or "" for all projects. */
  project: string;
  /** Only flags that are on in a serious environment. */
  onInProd: boolean;
  /** Only flags with a partial rollout in some environment. */
  partial: boolean;
  /** Only flags past their `expires` date. */
  expired: boolean;
  /** Only flags every environment serves the same way (all on at 100% without lists, or all off). */
  readyToRemove: boolean;
}
export const NO_FILTERS: Filters = { query: "", project: "", onInProd: false, partial: false, expired: false, readyToRemove: false };
export const isFiltering = (f: Filters): boolean =>
  f.query.trim() !== "" || f.project !== "" || f.onInProd || f.partial || f.expired || f.readyToRemove;
/**
 * A serious environment is one where changes go through review (`change: pull_request`), which is how
 * an instance marks production, or one named `prod` or `production`. A missing configuration entry counts
 * as `pull_request`, like the panel's change policy.
 */
export function isSerious(environments: PanelState["environments"], name: string): boolean {
  return (environments[name]?.change ?? "pull_request") === "pull_request" || name === "prod" || name === "production";
}
/** True when the flag is on for someone (enabled, rollout above 0) in at least one serious environment. */
export function onInProd(flag: PanelFlag, environments: PanelState["environments"]): boolean {
  return Object.entries(flag.states).some(([env, s]) => isSerious(environments, env) && s.enabled && s.rollout > 0);
}
/** True when the flag is on with a rollout strictly between 0 and 100 in at least one environment. */
export function partialRollout(flag: PanelFlag): boolean {
  return Object.values(flag.states).some((s) => s.enabled && s.rollout > 0 && s.rollout < 100);
}
export function matchesFlag(name: string, flag: PanelFlag, environments: PanelState["environments"], f: Filters): boolean {
  const q = f.query.trim().toLowerCase();
  if (q && !name.toLowerCase().includes(q) && !flag.description.toLowerCase().includes(q)) return false;
  if (f.onInProd && !onInProd(flag, environments)) return false;
  if (f.partial && !partialRollout(flag)) return false;
  if (f.expired && !flag.findings.includes("expired")) return false;
  if (f.readyToRemove && !flag.findings.includes("ready_to_remove")) return false;
  return true;
}
export interface ProjectView {
  project: string;
  total: number;
  /** Flag names that match, sorted. */
  flags: string[];
}
/** The projects to show with their matching flags. While filtering, projects without a match are dropped. */
export function visibleProjects(state: PanelState, f: Filters): ProjectView[] {
  const filtering = isFiltering(f);
  return Object.keys(state.projects)
    .sort()
    .filter((p) => f.project === "" || p === f.project)
    .map((project) => {
      const data = state.projects[project]!;
      const flags = Object.keys(data.flags)
        .sort()
        .filter((name) => matchesFlag(name, data.flags[name]!, state.environments, f));
      return { project, total: Object.keys(data.flags).length, flags };
    })
    .filter((v) => !filtering || v.flags.length > 0);
}
