/** The change engine: validates a panel change, edits the flags file, and commits it or opens a pull request. */
import {
  ENVIRONMENT_RE,
  EXPIRES_RE,
  FLAG_RE,
  FLAGS_DIR,
  MAIN_BRANCH,
  PR_LABEL,
  PROJECT_RE,
  MAX_STRING_VARIANT_LENGTH,
  MAX_VARIANTS,
  VARIANT_RE,
  type InstanceData,
  type PanelChange,
  type PanelChangeResult,
} from "../../contract.js";
import { CompileError } from "../../flags/errors.js";
import { checkFile, createFlag, deleteFlag, describeFlag, newProjectFile, setFlag, setLifecycle } from "../../flags/standalone.js";
import { GithubError, failureOf, isProtectionRejection, type RepoApi } from "./github.js";
import { PanelFailure } from "./failure.js";
import { toggleWorkflowWrite, type FileWrite } from "./toggle.js";
export interface ChangeContext {
  api: RepoApi;
  instance: InstanceData;
  login: string;
  now: () => number;
}
const BLOB_SHA_RE = /^[0-9a-f]{40}$/;
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function bad(problem: string): never {
  throw new PanelFailure("bad_request", [problem]);
}
function onlyKeys(body: Record<string, unknown>, allowed: string[]): void {
  for (const key of Object.keys(body)) if (!allowed.includes(key)) bad(`unknown field "${key}"`);
}
function str(body: Record<string, unknown>, key: string, re?: RegExp): string {
  const value = body[key];
  if (typeof value !== "string" || (re && !re.test(value))) return bad(`invalid ${key}`);
  return value;
}
function rolloutOf(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 100) {
    return bad("rollout must be an integer from 0 to 100");
  }
  return value;
}
function variantOf(value: unknown): string {
  if (typeof value !== "string" || !VARIANT_RE.test(value)) return bad("invalid variant name");
  return value;
}
function splitOf(value: unknown): Record<string, number> {
  if (!isRecord(value) || Object.keys(value).length === 0 || Object.keys(value).length > MAX_VARIANTS) return bad("split must be an object of weights");
  const split: Record<string, number> = {};
  for (const [name, weight] of Object.entries(value)) {
    variantOf(name);
    if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 0 || weight > 100) return bad("split weights must be integers from 0 to 100");
    split[name] = weight;
  }
  return split;
}
function targetsOf(value: unknown): Record<string, string[]> {
  if (!isRecord(value) || Object.keys(value).length > MAX_VARIANTS) return bad("targets must be an object of lists");
  const targets: Record<string, string[]> = {};
  for (const [name, list] of Object.entries(value)) {
    variantOf(name);
    if (!Array.isArray(list) || list.length > 500 || list.some((k) => typeof k !== "string" || k.length > 129)) {
      return bad("targets hold lists of up to 500 keys or @segment references");
    }
    targets[name] = list as string[];
  }
  return targets;
}
function variantsOf(value: unknown): Record<string, string | number> {
  if (!isRecord(value) || Object.keys(value).length > MAX_VARIANTS) return bad("variants must be an object of strings or numbers");
  const variants: Record<string, string | number> = {};
  for (const [name, v] of Object.entries(value)) {
    variantOf(name);
    const stringOk = typeof v === "string" && v.length <= MAX_STRING_VARIANT_LENGTH;
    if (!stringOk && !(typeof v === "number" && Number.isFinite(v))) return bad("variant values must be strings or finite numbers");
    variants[name] = v as string | number;
  }
  return variants;
}
function lifetimeOf(value: unknown, nullable: boolean): "temporary" | "permanent" | null {
  if (value === null && nullable) return null;
  if (value !== "temporary" && value !== "permanent") return bad('lifetime must be "temporary" or "permanent"');
  return value;
}
function expiresOf(value: unknown, nullable: boolean): string | null {
  if (value === null && nullable) return null;
  if (typeof value !== "string" || !EXPIRES_RE.test(value)) return bad("expires must be a date written YYYY-MM-DD");
  return value;
}
/** Validates the body of `POST /panel/api/changes`. */
export function parseChange(body: unknown): PanelChange {
  if (!isRecord(body)) return bad("body must be a JSON object");
  const project = str(body, "project", PROJECT_RE);
  const route = body["route"];
  const pullRequestOnly = (): "pull_request" | undefined => {
    if (route === undefined) return undefined;
    if (route !== "pull_request") return bad("invalid route");
    return route;
  };
  switch (body["type"]) {
    case "create_project":
      onlyKeys(body, ["type", "project"]);
      return { type: "create_project", project };
    case "set": {
      onlyKeys(body, ["type", "project", "sha", "environment", "flag", "enabled", "rollout", "serve", "split", "targets", "route"]);
      const change: PanelChange = {
        type: "set",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        environment: str(body, "environment", ENVIRONMENT_RE),
        flag: str(body, "flag", FLAG_RE),
      };
      if (body["enabled"] !== undefined) {
        if (typeof body["enabled"] !== "boolean") bad("enabled must be a boolean");
        change.enabled = body["enabled"] as boolean;
      }
      if (body["rollout"] !== undefined) change.rollout = rolloutOf(body["rollout"]);
      if (body["serve"] !== undefined) change.serve = variantOf(body["serve"]);
      if (body["split"] !== undefined) change.split = splitOf(body["split"]);
      if (body["targets"] !== undefined) change.targets = targetsOf(body["targets"]);
      if (change.serve !== undefined && change.split !== undefined) bad("a change sets serve or split, not both");
      if (change.rollout !== undefined && (change.serve !== undefined || change.split !== undefined || change.targets !== undefined)) {
        bad("rollout applies to boolean flags; serve, split and targets to multivariate ones");
      }
      if (
        change.enabled === undefined &&
        change.rollout === undefined &&
        change.serve === undefined &&
        change.split === undefined &&
        change.targets === undefined
      ) {
        bad("set needs enabled, rollout, serve, split or targets");
      }
      if (route !== undefined) {
        if (route !== "pull_request" && route !== "emergency_off") bad("invalid route");
        change.route = route as "pull_request" | "emergency_off";
      }
      return change;
    }
    case "create_flag": {
      onlyKeys(body, ["type", "project", "sha", "flag", "description", "lifetime", "expires", "flagType", "variants", "off", "states", "route"]);
      const change: PanelChange = {
        type: "create_flag",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        flag: str(body, "flag", FLAG_RE),
        description: str(body, "description"),
      };
      const route2 = pullRequestOnly();
      if (route2) change.route = route2;
      if (body["lifetime"] !== undefined) change.lifetime = lifetimeOf(body["lifetime"], false) as "temporary" | "permanent";
      if (body["expires"] !== undefined) change.expires = expiresOf(body["expires"], false) as string;
      if (body["flagType"] !== undefined) {
        if (body["flagType"] !== "string" && body["flagType"] !== "number") bad('flagType must be "string" or "number"');
        change.flagType = body["flagType"] as "string" | "number";
        change.variants = variantsOf(body["variants"]);
        change.off = variantOf(body["off"]);
      } else if (body["variants"] !== undefined || body["off"] !== undefined) {
        bad("variants and off need a flagType");
      }
      const states = body["states"];
      if (states !== undefined) {
        if (!isRecord(states)) return bad("states must be an object");
        change.states = {};
        for (const [env, s] of Object.entries(states)) {
          if (!ENVIRONMENT_RE.test(env) || !isRecord(s)) return bad(`invalid state for "${env}"`);
          onlyKeys(s, ["enabled", "rollout", "serve"]);
          if (typeof s["enabled"] !== "boolean") return bad(`invalid state for "${env}"`);
          change.states[env] =
            s["rollout"] === undefined
              ? { enabled: s["enabled"] }
              : { enabled: s["enabled"], rollout: rolloutOf(s["rollout"]) };
          if (s["serve"] !== undefined) change.states[env].serve = variantOf(s["serve"]);
        }
      }
      return change;
    }
    case "describe_flag": {
      onlyKeys(body, ["type", "project", "sha", "flag", "description", "lifetime", "expires", "route"]);
      const change: PanelChange = {
        type: "describe_flag",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        flag: str(body, "flag", FLAG_RE),
        description: str(body, "description"),
      };
      const route2 = pullRequestOnly();
      if (route2) change.route = route2;
      if (body["lifetime"] !== undefined) change.lifetime = lifetimeOf(body["lifetime"], true);
      if (body["expires"] !== undefined) change.expires = expiresOf(body["expires"], true);
      return change;
    }
    case "delete_flag": {
      onlyKeys(body, ["type", "project", "sha", "flag", "route"]);
      const change: PanelChange = {
        type: "delete_flag",
        project,
        sha: str(body, "sha", BLOB_SHA_RE),
        flag: str(body, "flag", FLAG_RE),
      };
      const route2 = pullRequestOnly();
      if (route2) change.route = route2;
      return change;
    }
    default:
      return bad("unknown change type");
  }
}
/** Maps a failed GitHub call to a panel failure. */
export function githubFailure(error: unknown): PanelFailure {
  if (error instanceof PanelFailure) return error;
  if (error instanceof GithubError) {
    if (isProtectionRejection(error)) return new PanelFailure("branch_protected", undefined, "pull_request");
    const code = failureOf(error);
    return new PanelFailure(code === "invalid" ? "invalid" : code, code === "invalid" && error.detail ? [error.detail] : undefined);
  }
  return new PanelFailure("internal");
}
function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(".", "");
}
const toProblems = (error: unknown): never => {
  if (error instanceof CompileError) throw new PanelFailure("invalid", error.problems);
  throw error;
};
/** Applies one change. Throws `PanelFailure`. */
export async function applyChange(ctx: ChangeContext, change: PanelChange): Promise<PanelChangeResult> {
  const { api, instance } = ctx;
  const path = `${FLAGS_DIR}/${change.project}.yaml`;
  const name = `${change.project}.yaml`;
  try {
    if (!(await api.repo()).permissions.push) throw new PanelFailure("forbidden");
    const mainSha = await api.head(MAIN_BRANCH);
    const policy = (env: string) => instance.environments[env]?.change ?? "pull_request";
    let text: string;
    let message: string;
    let route: "direct" | "pull_request";
    let fileSha: string | undefined;
    if (change.type === "create_project") {
      if (await api.read(path, mainSha)) throw new PanelFailure("conflict");
      try {
        text = newProjectFile(change.project, Object.keys(instance.environments));
      } catch (error) {
        return toProblems(error);
      }
      message = `flags: create project ${change.project}`;
      route = "pull_request";
    } else {
      const file = await api.read(path, mainSha);
      if (!file) throw new PanelFailure("not_found");
      if (file.sha !== change.sha) throw new PanelFailure("conflict");
      fileSha = file.sha;
      const checked = checkFile({ name, text: file.text });
      if (!checked.data) throw new PanelFailure("invalid", checked.problems);
      const data = checked.data;
      const anyPullRequest = data.environments.some((e) => policy(e) === "pull_request");
      const forced = change.route === "pull_request";
      try {
        switch (change.type) {
          case "set": {
            if (!data.environments.includes(change.environment)) {
              throw new PanelFailure("invalid", [`unknown environment "${change.environment}"`]);
            }
            text = setFlag(file.text, {
              name,
              project: change.project,
              env: change.environment,
              flag: change.flag,
              enabled: change.enabled,
              rollout: change.rollout,
              serve: change.serve,
              split: change.split,
              targets: change.targets,
            });
            const summary =
              (change.enabled === undefined ? "" : ` enabled=${change.enabled}`) +
              (change.rollout === undefined ? "" : ` rollout=${change.rollout}`) +
              (change.serve === undefined ? "" : ` serve=${change.serve}`) +
              (change.split === undefined ? "" : ` split=${Object.entries(change.split).map(([n, w]) => `${n}:${w}`).join(",")}`) +
              (change.targets === undefined ? "" : ` targets=${Object.values(change.targets).reduce((n, l) => n + l.length, 0)}`);
            message = `flags: set ${change.project}/${change.environment}/${change.flag}${summary}`;
            if (change.route === "emergency_off") {
              const onlyOff =
                change.enabled === false &&
                change.rollout === undefined &&
                change.serve === undefined &&
                change.split === undefined &&
                change.targets === undefined;
              if (!instance.environments[change.environment]?.emergency_off || !onlyOff) {
                throw new PanelFailure("invalid", [
                  "emergency_off is not enabled for this environment, or the change is not a plain turn-off",
                ]);
              }
              route = "direct";
            } else {
              route = forced ? "pull_request" : policy(change.environment);
            }
            break;
          }
          case "create_flag":
            text = createFlag(file.text, {
              name,
              project: change.project,
              flag: change.flag,
              description: change.description,
              lifetime: change.lifetime,
              expires: change.expires,
              type: change.flagType,
              variants: change.variants,
              off: change.off,
              states: change.states,
            });
            message = `flags: create ${change.project}/${change.flag}`;
            route = forced || anyPullRequest ? "pull_request" : "direct";
            break;
          case "describe_flag":
            text = describeFlag(file.text, {
              name,
              project: change.project,
              flag: change.flag,
              description: change.description,
            });
            if (change.lifetime !== undefined || change.expires !== undefined) {
              text = setLifecycle(text, {
                name,
                project: change.project,
                flag: change.flag,
                lifetime: change.lifetime,
                expires: change.expires,
              });
            }
            message = `flags: describe ${change.project}/${change.flag}`;
            route = forced || anyPullRequest ? "pull_request" : "direct";
            break;
          case "delete_flag": {
            const flag = data.flags[change.flag];
            if (!flag) throw new PanelFailure("invalid", [`unknown flag "${change.flag}"`]);
            const on = data.environments.filter((e) => (flag[e] as { enabled?: boolean } | undefined)?.enabled === true);
            if (on.length > 0) {
              throw new PanelFailure("invalid", [`flag "${change.flag}" is on in ${on.join(", ")}; turn it off everywhere first`]);
            }
            text = deleteFlag(file.text, { name, project: change.project, flag: change.flag });
            message = `flags: delete ${change.project}/${change.flag}`;
            route = forced || anyPullRequest ? "pull_request" : "direct";
            break;
          }
        }
      } catch (error) {
        return toProblems(error);
      }
      if (text === file.text) throw new PanelFailure("invalid", ["no change: the file already has this content"]);
    }
    // A change that adds or removes a flag or a project also rewrites the generated toggle workflow, in the same commit.
    let workflow: FileWrite | undefined;
    const note: { warning?: "toggle_workflow" } = {};
    if (change.type === "create_project" || change.type === "create_flag" || change.type === "delete_flag") {
      try {
        workflow = await toggleWorkflowWrite(api, instance, mainSha, new Map([[path, text]]));
      } catch {
        note.warning = "toggle_workflow";
      }
    }
    /** Commits the flags file, with the workflow beside it when GitHub accepts that; otherwise the flags file alone. */
    const commit = async (branch: string) => {
      if (workflow) {
        try {
          const done = await api.commitFiles({ branch, onto: mainSha, message, files: [{ path, text }, workflow] });
          return { sha: done.blobs[path] as string, commit: done.commit };
        } catch (error) {
          // The App may lack `workflows`, or the path may be protected: the flag change must not fail for it.
          if (!(error instanceof GithubError) || ![403, 404, 422].includes(error.status) || isProtectionRejection(error)) throw error;
          note.warning = "toggle_workflow";
        }
      }
      const done = await api.put({ path, branch, message, text, sha: fileSha });
      return { sha: done.sha, commit: done.commit };
    };
    if (route === "direct") {
      try {
        const done = await commit(MAIN_BRANCH);
        return { route, file: path, sha: done.sha, commit: done.commit, ...note };
      } catch (error) {
        throw githubFailure(error);
      }
    }
    const branch = `switch/${ctx.login}/${stamp(ctx.now())}`;
    await api.createBranch(branch, mainSha);
    const put = await commit(branch);
    const pr = await api.openPullRequest({
      title: message,
      body: `Opened from the Switch panel by @${ctx.login.replace(/[^A-Za-z0-9-]/g, "")}.`,
      head: branch,
      base: MAIN_BRANCH,
    });
    try {
      await api.label(pr.number, PR_LABEL);
    } catch {
      // The pull request exists; a missing label only hides it from the panel's list.
    }
    return { route, file: path, sha: put.sha, commit: put.commit, pullRequest: { ...pr, branch }, ...note };
  } catch (error) {
    throw githubFailure(error);
  }
}
