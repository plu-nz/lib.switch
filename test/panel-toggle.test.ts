/// <reference types="node" />
import { beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { toBase64Url } from "../src/server/panel/crypto.js";
import { renderToggleWorkflow } from "../src/flags/toggle-workflow.js";
import type { InstanceData, PanelChangeResult, Snapshot, SwitchEnv } from "../src/contract.js";
import { GithubMock, blobSha } from "./github-mock.js";

// The panel keeps .github/workflows/toggle.yml in step with the flags: one commit, a warning without the
// `workflows` permission, and never a customized file.
const ORIGIN = "https://switch.plu.nz";
const WORKFLOW = ".github/workflows/toggle.yml";
const SNAPSHOT: Snapshot = { schemaVersion: 1, revision: "0123456789abcdef0123456789abcdef01234567", projects: {} };
const SECRETS: SwitchEnv = {
  SWITCH_SESSION_KEY: toBase64Url(new Uint8Array(32).fill(7)),
  SWITCH_GITHUB_CLIENT_ID: "Iv1.client",
  SWITCH_GITHUB_CLIENT_SECRET: "client-secret",
};
const instanceOf = (prod: boolean): InstanceData => ({
  schemaVersion: 1,
  repository: "plu-nz/ops.switch",
  address: ORIGIN,
  environments: prod
    ? { dev: { change: "direct", emergency_off: false }, prod: { change: "pull_request", emergency_off: true } }
    : { dev: { change: "direct", emergency_off: false } },
});
const flagsFile = (envs: string[], flags: string[]) =>
  `project: stock\nenvironments: [${envs.join(", ")}]\nflags:\n${flags
    .map((f) => `  ${f}:\n    description: "The ${f} flag"\n${envs.map((e) => `    ${e}: { enabled: false }\n`).join("")}`)
    .join("")}`;
const toggleOf = (envs: string[], flags: string[]) =>
  renderToggleWorkflow({ ref: "v0.6.0", flags: flags.map((f) => `stock/${f}`), environments: envs });
const optionsOf = (text: string): string[] =>
  (parse(text) as { on: { workflow_dispatch: { inputs: { flag: { options: string[] } } } } }).on.workflow_dispatch.inputs.flag.options;

let gh: GithubMock;
const jar = new Map<string, string>();
let worker: ReturnType<typeof createSwitchWorker>;
let clock: number;

function boot(prod: boolean, flags: string[], toggle: string | null | undefined = undefined): void {
  const envs = prod ? ["dev", "prod"] : ["dev"];
  gh = new GithubMock();
  gh.branches["main"] = {
    "flags/stock.yaml": flagsFile(envs, flags),
    ...(toggle === null ? {} : { [WORKFLOW]: toggle ?? toggleOf(envs, flags) }),
  };
  jar.clear();
  clock = Date.parse("2026-03-04T05:06:07.089Z");
  worker = createSwitchWorker(SNAPSHOT, { instance: instanceOf(prod), fetch: gh.fetch, now: () => clock, wait: async () => {} });
}
async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const cookies = [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
  if (cookies) headers.set("Cookie", cookies);
  const res = await worker.fetch(new Request(ORIGIN + path, { ...init, headers, redirect: "manual" }), SECRETS);
  for (const line of res.headers.getSetCookie()) {
    const [pair = "", ...attrs] = line.split("; ");
    const eq = pair.indexOf("=");
    if (attrs.includes("Max-Age=0")) jar.delete(pair.slice(0, eq));
    else jar.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
  return res;
}
async function signIn(): Promise<void> {
  const login = await call("/panel/auth/login");
  const loc = new URL(login.headers.get("Location") as string);
  gh.challenge = loc.searchParams.get("code_challenge") as string;
  await call(`/panel/auth/callback?code=${gh.validCode}&state=${loc.searchParams.get("state")}`);
}
const post = (path: string, body: unknown) =>
  call(path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Switch-Panel": "1" },
  });
const mainFile = (path: string) => gh.branches["main"]?.[path];
async function change(body: Record<string, unknown>) {
  clock += 1000;
  const sha = await blobSha(mainFile("flags/stock.yaml") as string);
  const res = await post("/panel/api/changes", { project: "stock", sha, ...body });
  return { res, json: (await res.clone().json()) as PanelChangeResult & { error?: string } };
}
const createFlag = (flag: string) => change({ type: "create_flag", flag, description: `The ${flag} flag` });
const calls = (method: string, re: RegExp) => gh.calls.filter((c) => c.method === method && re.test(c.path));
const prNumber = (json: PanelChangeResult) => (json.pullRequest as { number: number }).number;

describe("direct route: one commit for the flags file and the workflow", () => {
  beforeEach(async () => {
    boot(false, ["alpha", "gamma"]);
    await signIn();
  });
  it("creates a flag and its option in the same commit on main, with a non-forced ref update", async () => {
    const before = gh.heads["main"];
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(200);
    expect(json.route).toBe("direct");
    expect(json.warning).toBeUndefined();
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha", "stock/beta", "stock/gamma"]);
    expect(mainFile("flags/stock.yaml")).toContain("  beta:");
    expect(gh.heads["main"]).not.toBe(before);
    expect(json.commit.sha).toBe(gh.heads["main"]);
    // The returned blob sha is the one the next change must send.
    expect(json.sha).toBe(await blobSha(mainFile("flags/stock.yaml") as string));
    expect(calls("PUT", /\/contents\//)).toHaveLength(0);
    const tree = calls("POST", /\/git\/trees$/)[0]?.body as { tree: { path: string }[] };
    expect(tree.tree.map((e) => e.path).sort()).toEqual([WORKFLOW, "flags/stock.yaml"]);
    const patch = calls("PATCH", /\/git\/refs\/heads\/main$/);
    expect(patch).toHaveLength(1);
    expect(patch[0]?.body).toMatchObject({ force: false });
    expect(patch[0]?.auth).toMatch(/^Bearer ghu_/);
  });
  it("deletes a flag and its option in the same commit", async () => {
    const { res } = await change({ type: "delete_flag", flag: "gamma" });
    expect(res.status).toBe(200);
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha"]);
    expect(mainFile("flags/stock.yaml")).not.toContain("gamma");
    expect(calls("PUT", /\/contents\//)).toHaveLength(0);
  });
  it("uses the placeholder option when the last flag is deleted", async () => {
    await change({ type: "delete_flag", flag: "gamma" });
    await change({ type: "delete_flag", flag: "alpha" });
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["(no flags)"]);
  });
  it("keeps the blob guarantee: a stale flags sha is a conflict and nothing is written", async () => {
    const before = { ...gh.branches["main"] };
    const res = await post("/panel/api/changes", { type: "create_flag", project: "stock", sha: "1".repeat(40), flag: "beta", description: "x" });
    expect(res.status).toBe(409);
    expect(gh.branches["main"]).toEqual(before);
    expect(calls("POST", /\/git\/commits$/)).toHaveLength(0);
  });
  it("answers conflict, writing nothing, when main moved between the read and the ref update", async () => {
    const real = gh.fetch;
    gh.fetch = async (input, init) => {
      if ((init?.method ?? "GET") === "POST" && String(input).endsWith("/git/commits")) {
        gh.heads["main"] = "f".repeat(40);
        gh.snapshots["f".repeat(40)] = { ...(gh.branches["main"] as Record<string, string>) };
      }
      return real(input, init);
    };
    worker = createSwitchWorker(SNAPSHOT, { instance: instanceOf(false), fetch: gh.fetch, now: () => clock, wait: async () => {} });
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(409);
    expect(json.error).toBe("conflict");
    expect(mainFile("flags/stock.yaml")).not.toContain("beta");
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha", "stock/gamma"]);
  });
  it("a describe or a set does not touch the workflow", async () => {
    const { res } = await change({ type: "describe_flag", flag: "alpha", description: "New words" });
    expect(res.status).toBe(200);
    expect(calls("POST", /\/git\/trees$/)).toHaveLength(0);
    expect(mainFile(WORKFLOW)).toBe(toggleOf(["dev"], ["alpha", "gamma"]));
  });
});

describe("pull request route", () => {
  beforeEach(async () => {
    boot(true, ["alpha"]);
    await signIn();
  });
  it("puts both files in the pull request branch, then accepting merges both", async () => {
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(200);
    expect(json.route).toBe("pull_request");
    const branch = json.pullRequest?.branch as string;
    expect(optionsOf(gh.branches[branch]?.[WORKFLOW] as string)).toEqual(["stock/alpha", "stock/beta"]);
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha"]);
    expect(calls("PUT", /\/contents\//)).toHaveLength(0);
    const sha = gh.heads[branch] as string;
    const merged = await post(`/panel/api/pulls/${prNumber(json)}/merge`, { sha });
    expect(merged.status, JSON.stringify(await merged.clone().json())).toBe(200);
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha", "stock/beta"]);
    expect(mainFile("flags/stock.yaml")).toContain("  beta:");
  });
  it("lists the workflow among the files of the pull request", async () => {
    const { json } = await createFlag("beta");
    const preview = await call(`/panel/api/pulls/${prNumber(json)}`);
    expect(((await preview.json()) as { files: string[] }).files).toEqual(["flags/stock.yaml", WORKFLOW]);
  });
  it("replays two pull requests that both rewrite the workflow: the second is regenerated from the replayed state", async () => {
    const first = await createFlag("beta");
    const second = await createFlag("delta");
    expect(optionsOf(gh.branches[second.json.pullRequest?.branch as string]?.[WORKFLOW] as string)).toEqual(["stock/alpha", "stock/delta"]);
    const a = await post(`/panel/api/pulls/${prNumber(first.json)}/merge`, { sha: gh.heads[first.json.pullRequest?.branch as string] });
    expect(a.status).toBe(200);
    const branch = second.json.pullRequest?.branch as string;
    const b = await post(`/panel/api/pulls/${prNumber(second.json)}/merge`, { sha: gh.heads[branch] });
    expect(b.status, JSON.stringify(await b.clone().json())).toBe(200);
    expect(((await b.json()) as { updated?: boolean }).updated).toBe(true);
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha", "stock/beta", "stock/delta"]);
    const text = mainFile("flags/stock.yaml") as string;
    expect(text).toContain("  beta:");
    expect(text).toContain("  delta:");
    // The rewritten branch was one commit on main with a force-with-lease style single ref update.
    expect(calls("PATCH", new RegExp(`/git/refs/heads/${branch.replace(/\//g, "/")}$`)).at(-1)?.body).toMatchObject({ force: true });
  });
  it("update leaves a customized workflow on main alone", async () => {
    const first = await createFlag("beta");
    const second = await createFlag("delta");
    await post(`/panel/api/pulls/${prNumber(first.json)}/merge`, { sha: gh.heads[first.json.pullRequest?.branch as string] });
    const custom = "name: My own toggle\n";
    (gh.branches["main"] as Record<string, string>)[WORKFLOW] = custom;
    const branch = second.json.pullRequest?.branch as string;
    const r = await post(`/panel/api/pulls/${prNumber(second.json)}/update`, { sha: gh.heads[branch] });
    expect(r.status, JSON.stringify(await r.clone().json())).toBe(200);
    expect(gh.branches[branch]?.[WORKFLOW]).toBe(custom);
  });
  it("accept refuses a workflow that is not what Switch generates", async () => {
    const { json } = await createFlag("beta");
    const branch = json.pullRequest?.branch as string;
    const files = gh.branches[branch] as Record<string, string>;
    files[WORKFLOW] = (files[WORKFLOW] as string) + "# extra\n";
    const sha = "8".repeat(40);
    gh.heads[branch] = sha;
    gh.snapshots[sha] = { ...files };
    const res = await post(`/panel/api/pulls/${prNumber(json)}/merge`, { sha });
    expect(res.status).toBe(422);
    expect(((await res.json()) as { problems: string[] }).problems[0]).toContain("not the generated file");
    expect(calls("PUT", /\/merge$/)).toHaveLength(0);
  });
  it("accept keeps a workflow that main customized: the branch is updated onto main's file", async () => {
    const { json } = await createFlag("beta");
    const branch = json.pullRequest?.branch as string;
    (gh.branches["main"] as Record<string, string>)[WORKFLOW] = "name: My own toggle\n";
    const res = await post(`/panel/api/pulls/${prNumber(json)}/merge`, { sha: gh.heads[branch] });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    expect(mainFile(WORKFLOW)).toBe("name: My own toggle\n");
    expect(mainFile("flags/stock.yaml")).toContain("  beta:");
  });
  it("still refuses any other file in the pull request", async () => {
    const { json } = await createFlag("beta");
    const branch = json.pullRequest?.branch as string;
    const files = gh.branches[branch] as Record<string, string>;
    files[".github/workflows/deploy.yml"] = "name: x\n";
    const sha = "7".repeat(40);
    gh.heads[branch] = sha;
    gh.snapshots[sha] = { ...files };
    const res = await post(`/panel/api/pulls/${prNumber(json)}/merge`, { sha });
    expect(res.status).toBe(422);
  });
});

describe("without the workflows permission", () => {
  it("commits the flags change alone on main and returns a warning", async () => {
    boot(false, ["alpha"]);
    gh.appPermissions = { actions: "read", contents: "write", metadata: "read", pull_requests: "write" };
    await signIn();
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(200);
    expect(json.warning).toBe("toggle_workflow");
    expect(json.route).toBe("direct");
    expect(mainFile("flags/stock.yaml")).toContain("  beta:");
    expect(optionsOf(mainFile(WORKFLOW) as string)).toEqual(["stock/alpha"]);
    expect(json.sha).toBe(await blobSha(mainFile("flags/stock.yaml") as string));
    expect(calls("PUT", /\/contents\/flags\/stock\.yaml$/)).toHaveLength(1);
  });
  it("opens the pull request with the flags change alone and returns a warning", async () => {
    boot(true, ["alpha"]);
    gh.appPermissions = { actions: "read", contents: "write", metadata: "read", pull_requests: "write" };
    await signIn();
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(200);
    expect(json.warning).toBe("toggle_workflow");
    expect(json.route).toBe("pull_request");
    const branch = json.pullRequest?.branch as string;
    expect(gh.branches[branch]?.["flags/stock.yaml"]).toContain("  beta:");
    expect(optionsOf(gh.branches[branch]?.[WORKFLOW] as string)).toEqual(["stock/alpha"]);
  });
  it("a branch protection rejection still surfaces as branch_protected", async () => {
    boot(false, ["alpha"]);
    await signIn();
    gh.rejectMainPut = { status: 422, message: "Protected branch update failed for refs/heads/main." };
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(409);
    expect(json.error).toBe("branch_protected");
  });
});

describe("a file Switch does not own", () => {
  it("never rewrites a customized toggle workflow and says nothing", async () => {
    boot(false, ["alpha"], "name: My own toggle\n");
    await signIn();
    const { res, json } = await createFlag("beta");
    expect(res.status).toBe(200);
    expect(json.warning).toBeUndefined();
    expect(mainFile(WORKFLOW)).toBe("name: My own toggle\n");
    expect(calls("POST", /\/git\/trees$/)).toHaveLength(0);
    expect(calls("PUT", /\/contents\/flags\/stock\.yaml$/)).toHaveLength(1);
  });
  it("never creates the workflow when there is none", async () => {
    boot(false, ["alpha"], null);
    await signIn();
    const { res } = await createFlag("beta");
    expect(res.status).toBe(200);
    expect(mainFile(WORKFLOW)).toBeUndefined();
  });
});

describe("a new project", () => {
  it("adds no option until it has flags, so the workflow is left as it is", async () => {
    boot(true, ["alpha"]);
    await signIn();
    clock += 1000;
    const res = await post("/panel/api/changes", { type: "create_project", project: "pallet" });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    expect(calls("POST", /\/git\/trees$/)).toHaveLength(0);
    expect(mainFile(WORKFLOW)).toBe(toggleOf(["dev", "prod"], ["alpha"]));
  });
});
