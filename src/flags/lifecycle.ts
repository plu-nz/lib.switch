/**
 * Flag lifecycle findings, computed from the current files only (no history). Shared by
 * `switch check` and the panel state. Runtime-neutral; the clock is the caller's.
 */
import type { PanelFinding } from "../contract.js";
import { isMultivariateFlag } from "./multivariate.js";
import type { FlagsFile } from "./parse.js";

/** True when `value` is a real calendar date written `YYYY-MM-DD`. */
export function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** Today in UTC as `YYYY-MM-DD`. */
export function todayUtc(now: Date): string {
  return now.toISOString().slice(0, 10);
}

interface RawState {
  enabled: boolean;
  rollout?: number;
  allow?: string[];
  deny?: string[];
  serve?: string;
  split?: Record<string, number>;
  targets?: Record<string, string[]>;
}

/** Findings of one flag at `today` (`YYYY-MM-DD`, UTC). Permanent flags never have any. */
export function flagFindings(file: FlagsFile, flag: string, today: string): PanelFinding[] {
  const body = file.flags[flag];
  if (!body) return [];
  const lifetime = body["lifetime"];
  if (lifetime === "permanent") return [];
  const findings: PanelFinding[] = [];
  const expires = body["expires"];
  if (lifetime === "temporary" && typeof expires === "string" && expires < today) findings.push("expired");
  const states = file.environments.map((env) => body[env] as RawState);
  // Boolean: fully on everywhere. Multivariate: enabled everywhere, one variant, no split or targets.
  const allOn = isMultivariateFlag(body)
    ? states.every((s) => s.enabled && s.serve !== undefined && s.serve === states[0]?.serve && !s.split && !Object.keys(s.targets ?? {}).length)
    : states.every((s) => s.enabled && (s.rollout ?? 100) === 100 && !s.allow?.length && !s.deny?.length);
  if (allOn) findings.push("ready_to_remove");
  return findings;
}

/** Segments of a file that no `allow` or `deny` references. Sorted. */
export function unusedSegments(file: FlagsFile): string[] {
  const used = new Set<string>();
  for (const body of Object.values(file.flags)) {
    for (const env of file.environments) {
      const s = body[env] as RawState;
      const items = [...(s.allow ?? []), ...(s.deny ?? []), ...Object.values(s.targets ?? {}).flat()];
      for (const item of items) if (item.startsWith("@")) used.add(item.slice(1));
    }
  }
  return Object.keys(file.segments ?? {})
    .filter((name) => !used.has(name))
    .sort();
}

export interface LifecycleReport {
  /** Expired flags with their date, sorted by flag name. */
  expired: { flag: string; expires: string }[];
  /** Temporary or unclassified flags that are fully on everywhere, sorted. */
  readyToRemove: string[];
  /** Flags with no `lifetime`. */
  unclassified: number;
  unusedSegments: string[];
}

export function lifecycleReport(file: FlagsFile, today: string): LifecycleReport {
  const report: LifecycleReport = { expired: [], readyToRemove: [], unclassified: 0, unusedSegments: unusedSegments(file) };
  for (const flag of Object.keys(file.flags).sort()) {
    const body = file.flags[flag] as Record<string, unknown>;
    if (body["lifetime"] === undefined) report.unclassified++;
    const findings = flagFindings(file, flag, today);
    if (findings.includes("expired")) report.expired.push({ flag, expires: String(body["expires"]) });
    if (findings.includes("ready_to_remove")) report.readyToRemove.push(flag);
  }
  return report;
}
