/**
 * Accepting (merging), updating, and discarding (closing) the pull requests the panel opened. Every call
 * acts with the signed-in user's token; the panel never merges anything that is not a `switch`-labelled
 * pull request from a `switch/` branch of the instance repository into `main`.
 */
import {
  MAIN_BRANCH,
  PR_LABEL,
  type InstanceData,
  type PanelPullPreview,
  type PanelPullResult,
} from "../../contract.js";
import { CompileError } from "../../flags/errors.js";
import {
  ReplayConflict,
  TOGGLE_WORKFLOW_PATH,
  affectedEnvironments,
  checkFile,
  diffOps,
  isGeneratedToggle,
  replayFile,
  toggleStatus,
} from "../../flags/standalone.js";
import { PanelFailure } from "./failure.js";
import { GithubError, isProtectionRejection, type MergeMethod, type RepoApi, type RepoPull } from "./github.js";
import { githubFailure } from "./changes.js";
import { flagsAt, toggleWorkflowWrite } from "./toggle.js";

export interface PullContext {
  api: RepoApi;
  instance: InstanceData;
  /** Public GitHub origin, for the link to the merge commit. */
  web: string;
  /** Waits while GitHub computes whether a pull request is mergeable. */
  wait: (ms: number) => Promise<void>;
}

const FILE_RE = /^flags\/([^/]+\.yaml)$/;
const BRANCH_PREFIX = "switch/";
const METHODS: MergeMethod[] = ["squash", "merge", "rebase"];

interface PullFile {
  path: string;
  /** `stock.yaml` */
  name: string;
  base: string | undefined;
  head: string;
  current: string | undefined;
}
interface Loaded {
  pull: RepoPull;
  mainSha: string;
  /** The flags files the pull request changes. */
  files: PullFile[];
  /** The generated toggle workflow, when the pull request changes it: regenerated, never replayed. */
  workflow?: { head: string; current: string | undefined };
}

/** Turns a refused replay into the panel's failures: a real conflict names the flag and environment. */
function replayFailure(error: unknown): never {
  if (error instanceof ReplayConflict) throw new PanelFailure("conflict", [error.reason]);
  if (error instanceof CompileError) throw new PanelFailure("invalid", error.problems);
  throw error;
}

async function loadPull(ctx: PullContext, number: number, expectedSha?: string): Promise<Loaded> {
  const { api, instance } = ctx;
  if (!(await api.repo()).permissions.push) throw new PanelFailure("forbidden");
  const pull = await api.pull(number);
  if (pull.state !== "open" || pull.merged) throw new PanelFailure("conflict");
  const refuse = (problem: string): never => {
    throw new PanelFailure("invalid", [problem]);
  };
  if (!pull.labels.includes(PR_LABEL)) refuse("not a pull request opened by the Switch panel");
  if (pull.base !== MAIN_BRANCH) refuse(`the pull request does not target ${MAIN_BRANCH}`);
  if (pull.head.repository.toLowerCase() !== instance.repository.toLowerCase()) {
    refuse("the pull request comes from another repository");
  }
  if (!pull.head.ref.startsWith(BRANCH_PREFIX)) refuse(`the branch does not start with ${BRANCH_PREFIX}`);
  if (expectedSha !== undefined && pull.head.sha !== expectedSha) throw new PanelFailure("conflict");
  const changed = await api.pullFiles(number);
  if (changed.length === 0 || changed.length >= 100) refuse("the pull request changes no files or too many");
  for (const f of changed) {
    if ((!FILE_RE.test(f.path) && f.path !== TOGGLE_WORKFLOW_PATH) || f.status === "removed") {
      refuse(`the pull request changes ${f.path}, which is not a flags file or the generated toggle workflow`);
    }
  }
  if (!changed.some((f) => FILE_RE.test(f.path))) refuse("the pull request changes no flags file");
  const mainSha = await api.head(MAIN_BRANCH);
  const mergeBase = await api.mergeBase(mainSha, pull.head.sha);
  const files: PullFile[] = [];
  let workflow: Loaded["workflow"];
  for (const f of changed) {
    if (f.path === TOGGLE_WORKFLOW_PATH) {
      const [head, current] = await Promise.all([api.read(f.path, pull.head.sha), api.read(f.path, mainSha)]);
      if (!head) refuse(`${f.path} cannot be read at the head of the pull request`);
      workflow = { head: (head as { text: string }).text, current: current?.text };
      continue;
    }
    const name = (FILE_RE.exec(f.path) as RegExpExecArray)[1] as string;
    const [base, head, current] = await Promise.all([
      api.read(f.path, mergeBase),
      api.read(f.path, pull.head.sha),
      api.read(f.path, mainSha),
    ]);
    if (!head) refuse(`${f.path} cannot be read at the head of the pull request`);
    files.push({ path: f.path, name, base: base?.text, head: (head as { text: string }).text, current: current?.text });
  }
  return { pull, mainSha, files, ...(workflow ? { workflow } : {}) };
}

/** Validates every flags file of the pull request as it stands at its head. */
async function validateHeads(ctx: PullContext, loaded: Loaded): Promise<void> {
  const problems = loaded.files.flatMap((f) => checkFile({ name: f.name, text: f.head }).problems);
  if (problems.length > 0) throw new PanelFailure("invalid", problems);
  const { workflow } = loaded;
  if (!workflow) return;
  // The workflow file is merged as the pull request has it, so it must be exactly what Switch generates for
  // the flags at the head of the branch, and it must still be a generated file on main.
  if (workflow.current === undefined || !isGeneratedToggle(workflow.current)) {
    throw new PanelFailure("invalid", [`${TOGGLE_WORKFLOW_PATH} is no longer generated on main: discard the pull request`]);
  }
  const flags = await flagsAt(ctx.api, loaded.pull.head.sha, new Map());
  const expected = flags
    ? toggleStatus(workflow.head, { flags, environments: Object.keys(ctx.instance.environments) }, "v0.0.0")
    : undefined;
  if (!expected || !isGeneratedToggle(workflow.head) || expected.status !== "current") {
    throw new PanelFailure("invalid", [`${TOGGLE_WORKFLOW_PATH} in the pull request is not the generated file`]);
  }
}

/** `GET /panel/api/pulls/<number>`. */
export async function previewPull(ctx: PullContext, number: number): Promise<PanelPullPreview> {
  try {
    const loaded = await loadPull(ctx, number);
    const environments = new Set<string>();
    const order: string[] = [];
    for (const f of loaded.files) {
      const head = checkFile({ name: f.name, text: f.head });
      if (!head.data) throw new PanelFailure("invalid", head.problems);
      if (f.base === undefined) continue;
      const base = checkFile({ name: f.name, text: f.base });
      if (!base.data) throw new PanelFailure("invalid", base.problems);
      let ops;
      try {
        ops = diffOps(base.data, head.data);
      } catch (error) {
        return replayFailure(error);
      }
      for (const env of affectedEnvironments(head.data, ops)) {
        if (!environments.has(env)) order.push(env);
        environments.add(env);
      }
    }
    const { pull } = loaded;
    return {
      number: pull.number,
      title: pull.title,
      url: pull.url,
      sha: pull.head.sha,
      files: [...loaded.files.map((f) => f.path), ...(loaded.workflow ? [TOGGLE_WORKFLOW_PATH] : [])],
      environments: order,
      mergeable: pull.mergeable,
    };
  } catch (error) {
    throw githubFailure(error);
  }
}

/**
 * Rewrites the pull request branch as one commit on top of the current `main` whose files are the
 * pull request's change replayed onto `main`. Resolves to the new head commit.
 */
async function updateBranch(ctx: PullContext, loaded: Loaded): Promise<string> {
  const writes: { path: string; text: string }[] = [];
  for (const f of loaded.files) {
    let result;
    try {
      result = replayFile({ name: f.name, base: f.base, head: f.head, current: f.current });
    } catch (error) {
      return replayFailure(error);
    }
    if (!result.applied) writes.push({ path: f.path, text: result.text });
  }
  if (writes.length === 0) {
    throw new PanelFailure("invalid", ["main already holds this change: discard the pull request"]);
  }
  const { pull, mainSha } = loaded;
  if (loaded.workflow) {
    const overrides = new Map(writes.map((w) => [w.path, w.text] as const));
    const workflow = await toggleWorkflowWrite(ctx.api, ctx.instance, mainSha, overrides);
    if (workflow) writes.push(workflow);
  }
  // The branch must still be where the user saw it; the forced update below replaces it in one step.
  if ((await ctx.api.head(pull.head.ref)) !== pull.head.sha) throw new PanelFailure("conflict");
  return ctx.api.rewriteBranch({ branch: pull.head.ref, onto: mainSha, message: pull.title, files: writes });
}

/** `POST /panel/api/pulls/<number>/update`. */
export async function updatePull(ctx: PullContext, number: number, sha: string): Promise<PanelPullResult> {
  try {
    const loaded = await loadPull(ctx, number, sha);
    const head = await updateBranch(ctx, loaded);
    return { action: "updated", number, sha: head };
  } catch (error) {
    throw githubFailure(error);
  }
}

/** `POST /panel/api/pulls/<number>/close`. */
export async function closePull(ctx: PullContext, number: number, sha: string): Promise<PanelPullResult> {
  try {
    const { pull } = await loadPull(ctx, number, sha);
    await ctx.api.closePull(number);
    await dropBranch(ctx, pull.head.ref);
    return { action: "closed", number };
  } catch (error) {
    throw githubFailure(error);
  }
}

async function dropBranch(ctx: PullContext, branch: string): Promise<void> {
  try {
    await ctx.api.deleteBranch(branch);
  } catch {
    // The pull request is done; a leftover branch is harmless.
  }
}

/** Waits (a few seconds at most) until GitHub knows whether the pull request merges cleanly. */
async function settled(ctx: PullContext, pull: RepoPull): Promise<RepoPull> {
  let now = pull;
  for (let i = 0; i < 4 && now.mergeable === null; i++) {
    await ctx.wait(1000);
    now = await ctx.api.pull(pull.number);
  }
  if (now.mergeable === null) {
    throw new PanelFailure("invalid", ["GitHub is still checking whether this pull request can be merged; try again in a moment"]);
  }
  return now;
}

async function mergeWith(ctx: PullContext, pull: RepoPull): Promise<string> {
  for (const [i, method] of METHODS.entries()) {
    try {
      return (await ctx.api.mergePull(pull.number, { sha: pull.head.sha, method, title: pull.title })).sha;
    } catch (error) {
      if (!(error instanceof GithubError)) throw error;
      const d = error.detail;
      if (error.status === 405 && /not mergeable/i.test(d)) {
        throw new PanelFailure("invalid", ["GitHub cannot merge this pull request: it has conflicts or is not ready"]);
      }
      if (error.status === 405 && /not allowed on this repository|merge method/i.test(d) && i < METHODS.length - 1) continue;
      if (error.status === 409 && /head branch was modified/i.test(d)) throw new PanelFailure("conflict");
      if (isProtectionRejection(error) || (error.status === 405 && /review|status check|required|protect|rule|policy/i.test(d))) {
        // Approval has to happen on GitHub; there is no pull request path left to fall back to.
        throw new PanelFailure("branch_protected");
      }
      throw error;
    }
  }
  throw new PanelFailure("invalid", ["the repository allows no merge method"]);
}

/** `POST /panel/api/pulls/<number>/merge`: updates a conflicting branch first when the replay is clean. */
export async function mergePull(ctx: PullContext, number: number, sha: string): Promise<PanelPullResult> {
  try {
    let loaded = await loadPull(ctx, number, sha);
    let pull = await settled(ctx, loaded.pull);
    let updated = false;
    if (pull.mergeable === false) {
      const head = await updateBranch(ctx, loaded);
      updated = true;
      loaded = await loadPull(ctx, number, head);
      pull = await settled(ctx, loaded.pull);
      if (pull.mergeable === false) throw new PanelFailure("invalid", ["the pull request still conflicts with main after the update"]);
    }
    await validateHeads(ctx, loaded);
    const merged = await mergeWith(ctx, pull);
    await dropBranch(ctx, pull.head.ref);
    return {
      action: "merged",
      number,
      commit: { sha: merged, url: `${ctx.web}/${ctx.instance.repository}/commit/${merged}` },
      ...(updated ? { updated: true } : {}),
    };
  } catch (error) {
    throw githubFailure(error);
  }
}

