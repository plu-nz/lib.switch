import {
  LOCAL_REVISION,
  SNAPSHOT_SCHEMA_VERSION,
  type EnvironmentFlags,
  type Snapshot,
} from "../contract.js";
import { parseFlagsText, type FlagsFile } from "./validate.js";

export interface SourceFile {
  /** File name such as "stock.yaml". */
  name: string;
  text: string;
}

export class CompileError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(problems.join("\n"));
    this.name = "CompileError";
    this.problems = problems;
  }
}

const REVISION_RE = /^(?:[0-9a-f]{40}|local)$/;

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
  const result = parseFlagsText(file.text);
  const problems = result.problems.map((p) => `${file.name}: ${p}`);
  if (result.data) {
    const expected = file.name.replace(/\.yaml$/, "");
    if (result.data.project !== expected) {
      problems.push(
        `${file.name}: project "${result.data.project}" must equal the file name "${expected}"`,
      );
    }
  }
  return problems.length > 0 ? { problems } : { data: result.data as FlagsFile, problems };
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
  for (const file of [...files].sort((a, b) => (a.project < b.project ? -1 : 1))) {
    const environments: Record<string, EnvironmentFlags> = {};
    for (const env of [...file.environments].sort()) {
      const flags: EnvironmentFlags = {};
      for (const name of Object.keys(file.flags).sort()) {
        const state = file.flags[name]?.[env] as { on: boolean; rollout?: number };
        flags[name] = { on: state.on, rollout: state.rollout ?? 100 };
      }
      environments[env] = flags;
    }
    projects[file.project] = { environments: sortedRecord(Object.entries(environments)) };
  }
  return { schemaVersion: SNAPSHOT_SCHEMA_VERSION, revision, projects };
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
