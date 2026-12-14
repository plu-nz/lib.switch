import {
  LOCAL_REVISION,
  REVISION_RE,
  SNAPSHOT_SCHEMA_VERSION,
  SNAPSHOT_SCHEMA_VERSION_MULTIVARIATE,
  type EnvironmentFlags,
  type Snapshot,
} from "../contract.js";
import { normalizeState } from "../rules.js";
import { buildMultivariateState, isMultivariateFlag } from "../flags/multivariate.js";
import { expandState } from "../flags/segments.js";
import { CompileError } from "../flags/errors.js";
import { checkFileWith, type FlagsFile, type SourceFile } from "../flags/parse.js";
import { parseFlagsText } from "./validate.js";

export { CompileError };
export type { SourceFile };

export function isRevision(value: string): boolean {
  return REVISION_RE.test(value);
}

/**
 * Revision precedence: explicit flag, then GITHUB_SHA, then `git rev-parse HEAD`,
 * then "local". An invalid explicit revision is an error; an invalid value from
 * the environment or git is skipped.
 */
export function resolveRevision(sources: {
  flag?: string | undefined;
  githubSha?: string | undefined;
  git: () => string | undefined;
}): string {
  if (sources.flag !== undefined) {
    if (!isRevision(sources.flag)) {
      throw new CompileError([`--revision must be a 40-character lowercase hex commit or "local"`]);
    }
    return sources.flag;
  }
  const candidates = [sources.githubSha, sources.git()];
  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed && isRevision(trimmed)) return trimmed;
  }
  return LOCAL_REVISION;
}

/** Validates one file and checks its name against the project. Returns problems prefixed with the file name. */
export function checkFile(file: SourceFile): { data?: FlagsFile; problems: string[] } {
  return checkFileWith(parseFlagsText, file);
}

/** Validates every file and returns all problems, or the parsed files. */
export function checkFiles(files: readonly SourceFile[]): { data: FlagsFile[]; problems: string[] } {
  const problems: string[] = [];
  const data: FlagsFile[] = [];
  const seen = new Map<string, string>();
  for (const file of [...files].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const result = checkFile(file);
    problems.push(...result.problems);
    if (result.data) {
      const previous = seen.get(result.data.project);
      if (previous !== undefined) {
        problems.push(`${file.name}: project "${result.data.project}" is already defined in ${previous}`);
      } else {
        seen.set(result.data.project, file.name);
        data.push(result.data);
      }
    }
  }
  if (files.length === 0) problems.push("no flags files found");
  return { data, problems };
}

function sortedRecord<T>(entries: Iterable<[string, T]>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) out[k] = v;
  return out;
}

export function buildSnapshot(files: readonly FlagsFile[], revision: string): Snapshot {
  const projects: Snapshot["projects"] = {};
  let multivariate = false;
  for (const file of [...files].sort((a, b) => (a.project < b.project ? -1 : 1))) {
    const environments: Record<string, EnvironmentFlags> = {};
    for (const env of [...file.environments].sort()) {
      const flags: EnvironmentFlags = {};
      for (const name of Object.keys(file.flags).sort()) {
        const body = file.flags[name] as Record<string, unknown>;
        if (isMultivariateFlag(body)) {
          multivariate = true;
          flags[name] = buildMultivariateState(body, body[env] as Record<string, unknown>, file.segments);
          continue;
        }
        const state = body[env] as { enabled: boolean; rollout?: number; allow?: string[]; deny?: string[] };
        // Segment references are expanded here, so the snapshot only ever holds keys.
        const { allow, deny } = expandState(state, file.segments);
        flags[name] = normalizeState({ enabled: state.enabled, rollout: state.rollout ?? 100, allow, deny });
      }
      environments[env] = flags;
    }
    projects[file.project] = { environments: sortedRecord(Object.entries(environments)) };
  }
  // Version 3 only when a multivariate flag needs it; otherwise the bytes are those of 0.8.
  return { schemaVersion: multivariate ? SNAPSHOT_SCHEMA_VERSION_MULTIVARIATE : SNAPSHOT_SCHEMA_VERSION, revision, projects };
}

/** Compact, deterministic JSON text of a snapshot. */
export function serializeSnapshot(snapshot: Snapshot): string {
  return JSON.stringify(snapshot);
}

export function compileFiles(files: readonly SourceFile[], revision: string): Snapshot {
  const { data, problems } = checkFiles(files);
  if (problems.length > 0) throw new CompileError(problems);
  return buildSnapshot(data, revision);
}
