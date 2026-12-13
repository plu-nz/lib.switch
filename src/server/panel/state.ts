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
import { checkFile } from "../../flags/standalone.js";
import { PanelFailure } from "./failure.js";
import type { RepoApi } from "./github.js";
const MAX_CONFLICT_LOOKUPS = 20;
export async function loadState(api: RepoApi, instance: InstanceData): Promise<PanelState> {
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
        const s = body[env] as { enabled: boolean; rollout?: number; allow?: string[]; deny?: string[] };
        states[env] = { enabled: s.enabled, rollout: s.rollout ?? 100 };
        // The lists are shown as counts only and are edited in YAML, never through the panel.
        if (s.allow && s.allow.length > 0) states[env].allow = s.allow.length;
        if (s.deny && s.deny.length > 0) states[env].deny = s.deny.length;
      }
      flags[flag] = { description: String(body["description"]), states };
    }
    projects[data.project] = { sha: file.sha, environments: data.environments, flags };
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
