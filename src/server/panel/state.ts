/** Reads the flags from main and the open pull requests for `GET /panel/api/state`. */
import {
  DEPLOY_WORKFLOW,
  FLAGS_DIR,
  MAIN_BRANCH,
  PR_LABEL,
  type InstanceData,
  type PanelDeploys,
  type PanelFlag,
  type PanelProject,
  type PanelState,
} from "../../contract.js";
import { flagFindings, todayUtc, unusedSegments } from "../../flags/lifecycle.js";
import { isMultivariateFlag } from "../../flags/multivariate.js";
import { expandState } from "../../flags/segments.js";
import { checkFile } from "../../flags/standalone.js";
import { PanelFailure } from "./failure.js";
import type { RepoApi } from "./github.js";
const MAX_CONFLICT_LOOKUPS = 20;
export async function loadState(api: RepoApi, instance: InstanceData, now: () => Date = () => new Date()): Promise<PanelState> {
  const today = todayUtc(now());
  const [repo, head, open] = await Promise.all([
    api.repo(),
    api.head(MAIN_BRANCH),
    api.openPullRequestsWithLabel(PR_LABEL),
  ]);
  // GitHub only reports a conflict per pull request; a failed lookup just shows no badge.
  const conflicts = await Promise.all(
    open.map((p, i) =>
      i < MAX_CONFLICT_LOOKUPS ? api.pull(p.number).then((r) => r.mergeable === false, () => false) : Promise.resolve(false),
    ),
  );
  const pullRequests = open.map((p, i) => ({ ...p, conflicting: conflicts[i] === true }));
  const entries = (await api.list(FLAGS_DIR, head)).filter((e) => e.name.endsWith(".yaml"));
  const files = await Promise.all(entries.map(async (e) => ({ name: e.name, file: await api.read(`${FLAGS_DIR}/${e.name}`, head) })));
  const projects: Record<string, PanelProject> = {};
  const invalid: PanelState["invalid"] = [];
  for (const { name, file } of files) {
    if (!file) continue;
    const checked = checkFile({ name, text: file.text });
    if (!checked.data) {
      invalid.push({ file: `${FLAGS_DIR}/${name}`, problems: checked.problems });
      continue;
    }
    const data = checked.data;
    const flags: PanelProject["flags"] = {};
    for (const [flag, body] of Object.entries(data.flags)) {
      const states: PanelFlag["states"] = {};
      for (const env of data.environments) {
        const s = body[env] as { enabled: boolean; rollout?: number; allow?: string[]; deny?: string[]; serve?: string; split?: Record<string, number>; targets?: Record<string, string[]> };
        states[env] = { enabled: s.enabled, rollout: s.rollout ?? 100 };
        if (isMultivariateFlag(body)) {
          // A multivariate state is shown whole: the rule and the targets are edited in the panel.
          if (s.serve !== undefined) states[env].serve = s.serve;
          if (s.split !== undefined) states[env].split = s.split;
          if (s.targets !== undefined && Object.values(s.targets).some((l) => l.length > 0)) states[env].targets = s.targets;
          continue;
        }
        // The lists are shown as counts (after expanding segments) and the segment names; they are edited in YAML, never through the panel.
        const expanded = expandState(s, data.segments);
        if (expanded.allow.length > 0) states[env].allow = expanded.allow.length;
        if (expanded.deny.length > 0) states[env].deny = expanded.deny.length;
        if (expanded.allowSegments.length > 0) states[env].allowSegments = expanded.allowSegments;
        if (expanded.denySegments.length > 0) states[env].denySegments = expanded.denySegments;
      }
      const entry: PanelFlag = { description: String(body["description"]), findings: flagFindings(data, flag, today), states };
      if (isMultivariateFlag(body)) {
        entry.type = body["type"] as "string" | "number" | "json";
        entry.variants = body["variants"] as NonNullable<PanelFlag["variants"]>;
        entry.off = String(body["off"]);
      }
      if (body["lifetime"] !== undefined) entry.lifetime = body["lifetime"] as "temporary" | "permanent";
      if (body["expires"] !== undefined) entry.expires = String(body["expires"]);
      flags[flag] = entry;
    }
    const project: PanelProject = { sha: file.sha, environments: data.environments, flags };
    if (data.segments && Object.keys(data.segments).length > 0) {
      const unused = new Set(unusedSegments(data));
      project.segments = {};
      for (const [name, segment] of Object.entries(data.segments)) {
        project.segments[name] = { description: segment.description, keys: segment.keys.length, used: !unused.has(name) };
      }
    }
    projects[data.project] = project;
  }
  return {
    repository: instance.repository,
    revision: head,
    canPush: repo.permissions.push,
    environments: instance.environments,
    projects,
    invalid,
    pullRequests,
  };
}
const SHA_RE = /^[0-9a-f]{40}$/;
export async function loadDeploys(api: RepoApi, liveRevision: string, sha: string | null): Promise<PanelDeploys> {
  if (sha === null || !SHA_RE.test(sha)) throw new PanelFailure("bad_request", ["sha must be a 40-character lowercase hex commit"]);
  const runs = await api.deployRuns(DEPLOY_WORKFLOW, sha);
  return { sha, live: liveRevision === sha, run: runs[0] ?? null };
}
