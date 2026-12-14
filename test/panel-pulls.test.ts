import { beforeEach, describe, expect, it } from "vitest";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { toBase64Url } from "../src/server/panel/crypto.js";
import type { InstanceData, PanelPullPreview, PanelPullResult, PanelState, Snapshot, SwitchEnv } from "../src/contract.js";
import { GithubMock, blobSha } from "./github-mock.js";

const ORIGIN = "https://switch.plu.nz";
const SNAPSHOT: Snapshot = { schemaVersion: 1, revision: "0123456789abcdef0123456789abcdef01234567", projects: {} };
const SECRETS: SwitchEnv = {
  SWITCH_SESSION_KEY: toBase64Url(new Uint8Array(32).fill(7)),
  SWITCH_GITHUB_CLIENT_ID: "Iv1.client",
  SWITCH_GITHUB_CLIENT_SECRET: "client-secret",
};
const INSTANCE: InstanceData = {
  schemaVersion: 1,
  repository: "plu-nz/ops.switch",
  address: ORIGIN,
  environments: {
    dev: { change: "direct", emergency_off: false },
    prod: { change: "pull_request", emergency_off: true },
  },
};
const EMPTY = "project: pallet\nenvironments: [dev, prod]\nflags: {}\n";
const STOCK = `# Stock flags
project: stock
environments: [dev, prod]
flags:
  # Opening CSV export.
  opening_csv:
    description: "Export the opening stock as CSV"
    dev: { enabled: true }
    prod: { enabled: true }
  new_scanner:
    description: "Scanner v2"
    dev: { enabled: false }
    prod: { enabled: false }
`;

let gh: GithubMock;
const jar = new Map<string, string>();
let clock: number;
let worker: ReturnType<typeof createSwitchWorker>;

function boot(files: Record<string, string>): void {
  gh = new GithubMock();
  gh.branches["main"] = { ...files };
  jar.clear();
  clock = Date.parse("2026-03-04T05:06:07.089Z");
  worker = createSwitchWorker(SNAPSHOT, { instance: INSTANCE, fetch: gh.fetch, now: () => clock, wait: async () => {} });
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
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  call(path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Switch-Panel": "1", ...headers },
  });
/** Opens a panel pull request through the change API; returns its number, branch, and head commit. */
async function open(project: string, change: Record<string, unknown>) {
  clock += 1000;
  const sha = await blobSha(gh.branches["main"]?.[`flags/${project}.yaml`] as string);
  const res = await post("/panel/api/changes", { project, sha, ...change });
  expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
  const pr = ((await res.json()) as { pullRequest: { number: number; branch: string } }).pullRequest;
  return { number: pr.number, branch: pr.branch, sha: gh.heads[pr.branch] as string };
}
const create = (project: string, flag: string) => open(project, { type: "create_flag", flag, description: `The ${flag} flag` });
const merge = (pr: { number: number; sha: string }, sha = pr.sha) => post(`/panel/api/pulls/${pr.number}/merge`, { sha });
const mainFile = (project: string) => gh.branches["main"]?.[`flags/${project}.yaml`] as string;
const mergeCalls = () => gh.calls.filter((c) => c.method === "PUT" && c.path.endsWith("/merge"));
const failure = async (res: Response) => (await res.json()) as { error: string; problems?: string[]; fallback?: string };

beforeEach(async () => {
  boot({ "flags/stock.yaml": STOCK, "flags/pallet.yaml": EMPTY });
  await signIn();
});

describe("accept", () => {
  it("merges with the user token, squashing with the pull request title, and deletes the branch", async () => {
    const pr = await create("stock", "extra");
    const res = await merge(pr);
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    const result = (await res.json()) as PanelPullResult;
    expect(result).toMatchObject({ action: "merged", number: pr.number, commit: { sha: gh.heads["main"] } });
    expect(result.commit?.url).toBe(`https://github.com/plu-nz/ops.switch/commit/${gh.heads["main"]}`);
    expect(mainFile("stock")).toContain("extra:");
    expect(mergeCalls()).toHaveLength(1);
    expect(mergeCalls()[0]?.auth).toMatch(/^Bearer ghu_/);
    expect(mergeCalls()[0]?.body).toEqual({ sha: pr.sha, merge_method: "squash", commit_title: "flags: create stock/extra" });
    expect(gh.heads[pr.branch]).toBeUndefined();
  });

  it("falls back from squash to merge to rebase when the repository refuses a method", async () => {
    gh.disallowedMethods = new Set(["squash", "merge"]);
    const pr = await create("stock", "extra");
    expect((await merge(pr)).status).toBe(200);
    expect(mergeCalls().map((c) => (c.body as { merge_method: string }).merge_method)).toEqual(["squash", "merge", "rebase"]);
    expect(mainFile("stock")).toContain("extra:");
  });

  it("refuses with branch_protected, without a fallback, when approval is required", async () => {
    const pr = await create("stock", "extra");
    gh.rejectMerge = { status: 405, message: "At least 1 approving review is required by reviewers with write access." };
    const res = await merge(pr);
    expect(res.status).toBe(409);
    expect(await failure(res)).toEqual({ error: "branch_protected" });
    expect(gh.heads[pr.branch]).toBeDefined();
    gh.rejectMerge = { status: 405, message: "Base branch policy prohibits the merge." };
    expect((await failure(await merge(pr))).error).toBe("branch_protected");
  });

  it("does not fail when the branch is already gone or cannot be deleted", async () => {
    gh.rejectBranchDelete = true;
    const pr = await create("stock", "extra");
    expect((await merge(pr)).status).toBe(200);
  });

  it("answers conflict when the head moved since the user looked, and merges nothing", async () => {
    const pr = await create("stock", "extra");
    const res = await merge(pr, "1".repeat(40));
    expect(res.status).toBe(409);
    expect((await failure(res)).error).toBe("conflict");
    expect(mergeCalls()).toHaveLength(0);
  });

  it("maps GitHub's head-modified answer to conflict", async () => {
    const pr = await create("stock", "extra");
    gh.rejectMerge = { status: 409, message: "Head branch was modified. Review and try the merge again." };
    expect((await failure(await merge(pr))).error).toBe("conflict");
  });

  it("refuses an invalid flags file at the head with its problems", async () => {
    const pr = await create("stock", "extra");
    (gh.branches[pr.branch] as Record<string, string>)["flags/stock.yaml"] = "project: stock\n";
    gh.heads[pr.branch] = "9".repeat(40);
    gh.snapshots["9".repeat(40)] = { ...(gh.branches[pr.branch] as Record<string, string>) };
    const res = await merge({ number: pr.number, sha: "9".repeat(40) });
    expect(res.status).toBe(422);
    expect((await failure(res)).problems?.length).toBeGreaterThan(0);
    expect(mergeCalls()).toHaveLength(0);
  });

  it("refuses when GitHub is still computing mergeability for too long, and succeeds after a short wait", async () => {
    const pr = await create("stock", "extra");
    const p = gh.pulls[0]!;
    p.pendingChecks = 2;
    expect((await merge(pr)).status).toBe(200);
    const pr2 = await create("stock", "more");
    gh.pulls[1]!.pendingChecks = 50;
    const res = await merge(pr2);
    expect(res.status).toBe(422);
    expect((await failure(res)).problems?.[0]).toContain("still checking");
  });
});

describe("guards", () => {
  const actions = ["merge", "close", "update"] as const;
  it("needs push access", async () => {
    const pr = await create("stock", "extra");
    gh.push = false;
    for (const a of actions) expect((await post(`/panel/api/pulls/${pr.number}/${a}`, { sha: pr.sha })).status).toBe(403);
    expect((await call(`/panel/api/pulls/${pr.number}`)).status).toBe(403);
    expect(mergeCalls()).toHaveLength(0);
  });
  it("refuses a pull request without the switch label, from a non-switch branch, from a fork, or to another base", async () => {
    const pr = await create("stock", "extra");
    const p = gh.pulls[0]!;
    const cases: [() => void, () => void][] = [
      [() => (p.labels = []), () => (p.labels = ["switch"])],
      [() => (p.base = "release"), () => (p.base = "main")],
      [() => (p.headRepo = "evil/ops.switch"), () => delete p.headRepo],
    ];
    for (const [break_, fix] of cases) {
      break_();
      for (const a of actions) {
        const res = await post(`/panel/api/pulls/${pr.number}/${a}`, { sha: pr.sha });
        expect(res.status).toBe(422);
      }
      fix();
    }
    // A branch outside switch/ is refused even with the label.
    gh.heads["feature/x"] = pr.sha;
    gh.branches["feature/x"] = { ...(gh.branches[pr.branch] as Record<string, string>) };
    p.head = "feature/x";
    for (const a of actions) expect((await post(`/panel/api/pulls/${pr.number}/${a}`, { sha: pr.sha })).status).toBe(422);
    expect(mergeCalls()).toHaveLength(0);
    expect(gh.calls.some((c) => c.method === "PATCH")).toBe(false);
  });
  it("refuses a pull request that is not open or does not exist", async () => {
    const pr = await create("stock", "extra");
    gh.pulls[0]!.state = "closed";
    expect((await merge(pr)).status).toBe(409);
    expect((await post("/panel/api/pulls/99/merge", { sha: pr.sha })).status).toBe(404);
  });
  it("refuses a pull request that touches files other than flags files", async () => {
    const pr = await create("stock", "extra");
    (gh.branches[pr.branch] as Record<string, string>)[".github/workflows/deploy.yml"] = "x";
    const res = await merge(pr);
    expect(res.status).toBe(422);
    expect((await failure(res)).problems?.[0]).toContain("not a flags file");
  });
  it("has the same request protection as POST /panel/api/changes", async () => {
    const pr = await create("stock", "extra");
    const path = `/panel/api/pulls/${pr.number}/merge`;
    expect((await post(path, { sha: pr.sha }, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await post(path, { sha: pr.sha }, { "X-Switch-Panel": "0" })).status).toBe(403);
    expect((await call(path, { method: "POST", body: "{}", headers: { Origin: ORIGIN, "X-Switch-Panel": "1" } })).status).toBe(403);
    expect((await call(path)).status).toBe(405);
    expect((await post(path, { sha: "nope" })).status).toBe(400);
    expect((await post(path, { sha: pr.sha, extra: 1 })).status).toBe(400);
    expect((await post("/panel/api/pulls/abc/merge", { sha: pr.sha })).status).toBe(404);
    jar.clear();
    expect((await post(path, { sha: pr.sha })).status).toBe(401);
    expect(mergeCalls()).toHaveLength(0);
  });
});

describe("discard", () => {
  it("closes the pull request and deletes its branch", async () => {
    const pr = await create("stock", "extra");
    const res = await post(`/panel/api/pulls/${pr.number}/close`, { sha: pr.sha });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ action: "closed", number: pr.number });
    expect(gh.pulls[0]?.state).toBe("closed");
    expect(gh.heads[pr.branch]).toBeUndefined();
    expect(mainFile("stock")).toBe(STOCK);
  });
  it("answers conflict for a stale head and succeeds when the branch cannot be deleted", async () => {
    const pr = await create("stock", "extra");
    expect((await post(`/panel/api/pulls/${pr.number}/close`, { sha: "1".repeat(40) })).status).toBe(409);
    gh.rejectBranchDelete = true;
    expect((await post(`/panel/api/pulls/${pr.number}/close`, { sha: pr.sha })).status).toBe(200);
  });
});

describe("preview", () => {
  it("names the environments a pull request changes", async () => {
    const created = await create("stock", "extra");
    const set = await open("stock", { type: "set", environment: "prod", flag: "opening_csv", enabled: false });
    const described = await open("stock", { type: "describe_flag", flag: "new_scanner", description: "Scanner", route: "pull_request" });
    const get = async (n: number) => (await (await call(`/panel/api/pulls/${n}`)).json()) as PanelPullPreview;
    expect(await get(created.number)).toMatchObject({ number: created.number, sha: created.sha, files: ["flags/stock.yaml"], environments: ["dev", "prod"], mergeable: true });
    expect((await get(set.number)).environments).toEqual(["prod"]);
    expect((await get(described.number)).environments).toEqual([]);
  });
});

describe("conflicts between panel pull requests", () => {
  it("replays the second of two flag creations from `flags: {}` (the pallet case) when accepting it", async () => {
    const a = await create("pallet", "storefront");
    const b = await create("pallet", "people");
    expect(gh.pulls.map((p) => p.number)).toEqual([a.number, b.number]);
    expect((await merge(b)).status).toBe(200);
    const state = (await (await call("/panel/api/state")).json()) as PanelState;
    expect(state.pullRequests).toMatchObject([{ number: a.number, conflicting: true, sha: a.sha }]);
    const res = await merge(a);
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    expect(((await res.json()) as PanelPullResult).updated).toBe(true);
    const text = mainFile("pallet");
    expect(text).toContain("people:");
    expect(text).toContain("storefront:");
    expect(text).not.toContain("{}");
    expect(gh.heads[a.branch]).toBeUndefined();
  });

  it("updates the branch on its own: one commit on top of main, authored with the user token, forced in one step", async () => {
    const a = await create("pallet", "storefront");
    const b = await create("pallet", "people");
    await merge(b);
    const res = await post(`/panel/api/pulls/${a.number}/update`, { sha: a.sha });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    const result = (await res.json()) as PanelPullResult;
    expect(result.action).toBe("updated");
    expect(result.sha).toBe(gh.heads[a.branch]);
    expect(result.sha).not.toBe(a.sha);
    const branch = gh.branches[a.branch]?.["flags/pallet.yaml"] as string;
    expect(branch.startsWith(mainFile("pallet").trimEnd())).toBe(true);
    expect(branch).toContain("storefront:");
    // The same pull request now merges without another update.
    const p = (await (await call(`/panel/api/pulls/${a.number}`)).json()) as PanelPullPreview;
    expect(p.mergeable).toBe(true);
    const git = gh.calls.filter((c) => /\/git\/(blobs|trees|commits)$/.test(c.path) || (c.method === "PATCH" && c.path.includes("/git/refs/")));
    expect(git.map((c) => c.method + " " + c.path.split("/git/")[1])).toEqual(["POST blobs", "POST trees", "POST commits", `PATCH refs/heads/${a.branch}`]);
    expect(git.every((c) => /^Bearer ghu_/.test(c.auth ?? ""))).toBe(true);
    expect(git[3]?.body).toMatchObject({ force: true });
    expect(gh.calls.some((c) => c.path.includes("update-branch"))).toBe(false);
  });

  it("keeps lifetime, expires, segments and @ references of main and of the pull request across an update", async () => {
    const LC = `# Stock flags
project: stock
environments: [dev, prod]
segments:
  # Beta group.
  beta:
    description: Beta testers
    keys: [u1, u2]
flags:
  old_flag:
    description: Old
    lifetime: temporary
    expires: 2027-01-31
    dev: { enabled: true, allow: ["@beta"] }
    prod: { enabled: true, rollout: 10, deny: ["@beta"] }
  kill:
    description: Kill switch
    lifetime: permanent
    dev: { enabled: true }
    prod: { enabled: true }
`;
    gh.branches["main"]!["flags/stock.yaml"] = LC;
    const a = await open("stock", { type: "create_flag", flag: "newer", description: "Newer", lifetime: "temporary", expires: "2027-03-01" });
    const b = await open("stock", { type: "set", environment: "prod", flag: "kill", enabled: false });
    expect((await merge(b)).status).toBe(200);
    const merged = mainFile("stock");
    expect(merged).toContain("lifetime: permanent");
    expect(merged).toContain("# Beta group.");
    const res = await post(`/panel/api/pulls/${a.number}/update`, { sha: a.sha });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    expect(((await res.json()) as PanelPullResult).action).toBe("updated");
    const branch = gh.branches[a.branch]?.["flags/stock.yaml"] as string;
    // Everything on main is untouched, byte for byte; the pull request only appends its flag.
    expect(branch.startsWith(merged.trimEnd())).toBe(true);
    const added = branch.slice(merged.trimEnd().length);
    expect(added).toMatch(/newer:\n\s+description: "Newer"\n\s+lifetime: temporary\n\s+expires: 2027-03-01\n/);
    expect(branch).toContain('allow: ["@beta"]');
    expect(branch).toContain('deny: ["@beta"]');
    expect(branch).toContain("expires: 2027-01-31");
    expect(branch).toContain("keys: [u1, u2]");
  });

  it("replays a creation on top of an existing map and keeps comments", async () => {
    const a = await create("stock", "alpha");
    const b = await create("stock", "beta");
    await merge(a);
    expect(gh.pulls[1]?.number).toBe(b.number);
    expect((await merge(b)).status).toBe(200);
    const text = mainFile("stock");
    expect(text).toContain("# Stock flags");
    expect(text).toContain("  # Opening CSV export.\n  opening_csv:");
    expect(text.indexOf("alpha:")).toBeLessThan(text.indexOf("beta:"));
  });

  it("replays a set against a set on another flag", async () => {
    const a = await open("stock", { type: "set", environment: "prod", flag: "opening_csv", enabled: false });
    const b = await open("stock", { type: "set", environment: "prod", flag: "new_scanner", enabled: true });
    await merge(a);
    expect((await merge(b)).status).toBe(200);
    const text = mainFile("stock");
    expect(text).toMatch(/opening_csv:[\s\S]*prod: \{ enabled: false \}[\s\S]*new_scanner:[\s\S]*prod: \{ enabled: true \}/);
    expect(text).toContain("# Stock flags");
  });

  it("combines different fields of the same flag and environment", async () => {
    const a = await open("stock", { type: "set", environment: "prod", flag: "opening_csv", enabled: false });
    const b = await open("stock", { type: "set", environment: "prod", flag: "opening_csv", rollout: 40 });
    await merge(a);
    expect((await merge(b)).status).toBe(200);
    expect(mainFile("stock")).toMatch(/prod: \{ rollout: 40, enabled: false \}|prod: \{ enabled: false, rollout: 40 \}/);
  });

  it("refuses a real conflict, naming the flag and environment, and leaves the branch alone", async () => {
    const a = await open("stock", { type: "set", environment: "prod", flag: "opening_csv", rollout: 50 });
    const b = await open("stock", { type: "set", environment: "prod", flag: "opening_csv", rollout: 20 });
    await merge(a);
    const res = await merge(b);
    expect(res.status).toBe(409);
    const body = await failure(res);
    expect(body.error).toBe("conflict");
    expect(body.problems?.join(" ")).toMatch(/opening_csv.*prod/);
    expect(gh.heads[b.branch]).toBe(b.sha);
    expect(mergeCalls()).toHaveLength(1);
    expect((await post(`/panel/api/pulls/${b.number}/update`, { sha: b.sha })).status).toBe(409);
    expect(gh.heads[b.branch]).toBe(b.sha);
  });

  it("refuses to create a flag that main now defines differently,", async () => {
    const a = await open("stock", { type: "create_flag", flag: "extra", description: "One" });
    const b = await open("stock", { type: "create_flag", flag: "extra", description: "Two" });
    await merge(a);
    const res = await merge(b);
    expect(res.status).toBe(409);
    expect((await failure(res)).problems?.[0]).toContain('"extra" already exists');
  });

  it("treats a change main already holds as applied: nothing to merge, discard it", async () => {
    // b is based on the file before zzz; main gets zzz and extra through other pull requests first.
    const b = await open("stock", { type: "create_flag", flag: "extra", description: "Same" });
    await merge(await create("stock", "zzz"));
    const a = await open("stock", { type: "create_flag", flag: "extra", description: "Same" });
    await merge(a);
    const res = await merge(b);
    expect(res.status).toBe(422);
    expect((await failure(res)).problems?.[0]).toContain("already holds");
    expect(gh.heads[b.branch]).toBe(b.sha);
  });

  it("answers conflict for a stale head on update and never rewrites it", async () => {
    const a = await create("pallet", "storefront");
    const b = await create("pallet", "people");
    await merge(b);
    expect((await post(`/panel/api/pulls/${a.number}/update`, { sha: "1".repeat(40) })).status).toBe(409);
    expect(gh.heads[a.branch]).toBe(a.sha);
  });
});
