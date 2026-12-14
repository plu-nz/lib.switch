import { beforeEach, describe, expect, it } from "vitest";
import { createSwitchApp } from "../src/server/index.js";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { toBase64Url } from "../src/server/panel/crypto.js";
import type { InstanceData, PanelChangeResult, PanelDeploys, PanelState, Snapshot, SwitchEnv } from "../src/contract.js";
import { GithubMock, blobSha } from "./github-mock.js";

const ORIGIN = "https://switch.plu.nz";
const REV = "0123456789abcdef0123456789abcdef01234567";
const SNAPSHOT: Snapshot = { schemaVersion: 1, revision: REV, projects: {} };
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
const SHOP_ENVS = `project: shop
environments: [prod]
flags:
  banner:
    description: "Banner"
    prod: { enabled: false }
`;

/** A cookie jar that honours Path and Max-Age, like a browser would. */
class Jar {
  cookies = new Map<string, { value: string; path: string; attrs: string }>();
  store(res: Response): void {
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split("; ");
      const eq = (pair as string).indexOf("=");
      const name = (pair as string).slice(0, eq);
      const value = (pair as string).slice(eq + 1);
      const path = attrs.find((a) => a.startsWith("Path="))?.slice(5) ?? "/";
      if (attrs.includes("Max-Age=0")) this.cookies.delete(name);
      else this.cookies.set(name, { value, path, attrs: attrs.join("; ") });
    }
  }
  header(path: string): string {
    return [...this.cookies].filter(([, c]) => path.startsWith(c.path)).map(([n, c]) => `${n}=${c.value}`).join("; ");
  }
}

let gh: GithubMock;
let jar: Jar;
let clock: number;
let worker: ReturnType<typeof createSwitchWorker>;

async function boot(extra: Partial<Parameters<typeof createSwitchWorker>[1] & object> = {}, instance: InstanceData = INSTANCE) {
  gh = new GithubMock();
  gh.branches["main"] = { "flags/stock.yaml": STOCK };
  jar = new Jar();
  clock = Date.parse("2026-03-04T05:06:07.089Z");
  worker = createSwitchWorker(SNAPSHOT, { instance, fetch: gh.fetch, now: () => clock, ...extra });
}
beforeEach(() => boot());

async function call(path: string, init: RequestInit = {}, env: SwitchEnv = SECRETS): Promise<Response> {
  const headers = new Headers(init.headers);
  const cookie = jar.header(new URL(ORIGIN + path).pathname);
  if (cookie && !headers.has("Cookie")) headers.set("Cookie", cookie);
  const res = await worker.fetch(new Request(ORIGIN + path, { ...init, headers, redirect: "manual" }), env);
  jar.store(res);
  return res;
}
async function signIn(): Promise<Response> {
  const login = await call("/panel/auth/login");
  expect(login.status).toBe(302);
  const loc = new URL(login.headers.get("Location") as string);
  gh.challenge = loc.searchParams.get("code_challenge") as string;
  return call(`/panel/auth/callback?code=${gh.validCode}&state=${loc.searchParams.get("state")}`);
}
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  call(path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Switch-Panel": "1", ...headers },
  });
async function stockSha(): Promise<string> {
  return blobSha(gh.branches["main"]?.["flags/stock.yaml"] as string);
}
async function change(body: Record<string, unknown>, withSha = true) {
  return post("/panel/api/changes", { project: "stock", ...(withSha ? { sha: await stockSha() } : {}), ...body });
}
const putsOn = (branch: string) => gh.calls.filter((c) => c.method === "PUT" && (c.body as { branch: string }).branch === branch);

describe("sign-in", () => {
  it("redirects to GitHub with state and PKCE S256 and sets a short-lived Lax cookie", async () => {
    const res = await call("/panel/auth/login");
    expect(res.status).toBe(302);
    const loc = new URL(res.headers.get("Location") as string);
    expect(loc.origin + loc.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(loc.searchParams.get("client_id")).toBe("Iv1.client");
    expect(loc.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/panel/auth/callback`);
    expect(loc.searchParams.get("code_challenge_method")).toBe("S256");
    expect(loc.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(loc.searchParams.get("state")).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    const cookie = res.headers.get("Set-Cookie") as string;
    expect(cookie).toMatch(/^switch_oauth=[A-Za-z0-9_-]+; Path=\/panel\/auth\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600$/);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
  it("completes the callback, stores tokens only in the encrypted cookie, and clears the sign-in cookie", async () => {
    const res = await signIn();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/");
    const cookies = res.headers.getSetCookie();
    const session = cookies.find((c) => c.startsWith("switch_session="));
    expect(session).toMatch(/; Path=\/panel\/; Secure; HttpOnly; SameSite=Strict$/);
    expect(session).not.toContain("ghu_");
    expect(atob((session as string).slice(15).split(";")[0]!.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain("ghu_");
    expect(cookies.some((c) => c.startsWith("switch_oauth=;") && c.includes("Max-Age=0"))).toBe(true);
    expect(JSON.stringify(await (await call("/panel/api/session")).json())).not.toContain("ghu_");
    // The token request carried the verifier and the client secret, never the browser.
    const exchange = gh.calls.find((c) => c.path === "/login/oauth/access_token");
    expect((exchange?.body as Record<string, string>)["code_verifier"]).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
  it("rejects a wrong state, a missing cookie, a bad code, and an expired sign-in", async () => {
    const login = await call("/panel/auth/login");
    const loc = new URL(login.headers.get("Location") as string);
    gh.challenge = loc.searchParams.get("code_challenge") as string;
    const wrong = await call(`/panel/auth/callback?code=${gh.validCode}&state=nope`);
    expect(wrong.headers.get("Location")).toBe("/?auth=failed");
    expect(jar.cookies.has("switch_session")).toBe(false);
    const state = loc.searchParams.get("state");
    // The wrong-state attempt cleared the cookie; sign-in again for the next cases.
    expect((await call(`/panel/auth/callback?code=${gh.validCode}&state=${state}`)).headers.get("Location")).toBe("/?auth=failed");
    await call("/panel/auth/login");
    const second = new URL((await call("/panel/auth/login")).headers.get("Location") as string);
    gh.challenge = second.searchParams.get("code_challenge") as string;
    expect((await call(`/panel/auth/callback?code=bad&state=${second.searchParams.get("state")}`)).headers.get("Location")).toBe("/?auth=failed");
    await call("/panel/auth/login");
    const third = new URL((await call("/panel/auth/login")).headers.get("Location") as string);
    gh.challenge = third.searchParams.get("code_challenge") as string;
    clock += 601_000;
    expect((await call(`/panel/auth/callback?code=${gh.validCode}&state=${third.searchParams.get("state")}`)).headers.get("Location")).toBe("/?auth=failed");
  });
  it("is not configured without the secrets", async () => {
    const res = await call("/panel/auth/login", {}, {});
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "not_configured" });
    expect((await call("/panel/api/session", {}, {})).status).toBe(503);
  });
  it("rejects a session key that is not 32 bytes", async () => {
    expect((await call("/panel/auth/login", {}, { ...SECRETS, SWITCH_SESSION_KEY: "short" })).status).toBe(503);
  });
});

describe("session", () => {
  it("is 401 without a cookie, with a forged cookie, and with a cookie sealed under another key", async () => {
    expect((await call("/panel/api/session")).status).toBe(401);
    expect((await call("/panel/api/session", { headers: { Cookie: "switch_session=AAAA" } })).status).toBe(401);
    await signIn();
    const other = { ...SECRETS, SWITCH_SESSION_KEY: toBase64Url(new Uint8Array(32).fill(9)) };
    const res = await call("/panel/api/session", {}, other);
    expect(res.status).toBe(401);
    expect(res.headers.getSetCookie().some((c) => c.startsWith("switch_session=;"))).toBe(true);
  });
  it("returns the login and avatar", async () => {
    await signIn();
    const res = await call("/panel/api/session");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ login: "ana", avatarUrl: "https://avatars.githubusercontent.com/u/1" });
  });
  it("refreshes an expired access token transparently and rotates the cookie", async () => {
    await signIn();
    const before = jar.cookies.get("switch_session")?.value;
    clock += 8 * 3600 * 1000;
    const res = await call("/panel/api/session");
    expect(res.status).toBe(200);
    expect(jar.cookies.get("switch_session")?.value).not.toBe(before);
    const refresh = gh.calls.find((c) => (c.body as Record<string, string> | undefined)?.["grant_type"] === "refresh_token");
    expect(refresh).toBeTruthy();
    // The refreshed token is used for GitHub calls.
    await call("/panel/api/state");
    expect(gh.calls.at(-1)?.auth).toBe("Bearer ghu_2");
  });
  it("signs the user out when the refresh fails", async () => {
    await signIn();
    gh.refreshTokens.clear();
    clock += 8 * 3600 * 1000;
    const res = await call("/panel/api/session");
    expect(res.status).toBe(401);
    expect(jar.cookies.has("switch_session")).toBe(false);
  });
  it("signs the user out when GitHub rejects the token", async () => {
    await signIn();
    gh.tokenCounter = 0;
    jar.cookies.get("switch_session"); // keep the cookie; make GitHub refuse its token
    const real = gh.fetch;
    gh.fetch = async (i, init) => (String(i).includes("/repos/") ? new Response('{"message":"Bad credentials"}', { status: 401 }) : real(i, init));
    worker = createSwitchWorker(SNAPSHOT, { instance: INSTANCE, fetch: gh.fetch, now: () => clock });
    const res = await call("/panel/api/state");
    expect(res.status).toBe(401);
    expect(jar.cookies.has("switch_session")).toBe(false);
  });
  it("signs out with a protected POST that clears the cookie and revokes the token", async () => {
    await signIn();
    expect((await call("/panel/auth/logout", { method: "POST" })).status).toBe(403);
    const res = await post("/panel/auth/logout", {});
    expect(res.status).toBe(200);
    expect(jar.cookies.has("switch_session")).toBe(false);
    expect(gh.revoked).toEqual(["ghu_1"]);
    expect((await call("/panel/api/session")).status).toBe(401);
    expect((await call("/panel/auth/logout")).status).toBe(405);
  });
});

describe("request protection", () => {
  beforeEach(async () => {
    await signIn();
  });
  it("rejects a change without the panel header, with a foreign origin, or with a non-JSON body", async () => {
    const body = { type: "set", project: "stock", sha: await stockSha(), environment: "dev", flag: "opening_csv", enabled: false };
    const send = (headers: Record<string, string>) =>
      call("/panel/api/changes", { method: "POST", body: JSON.stringify(body), headers });
    const good = { "Content-Type": "application/json", Origin: ORIGIN, "X-Switch-Panel": "1" };
    expect((await send({ ...good, "X-Switch-Panel": "0" })).status).toBe(403);
    const { "X-Switch-Panel": _h, ...noHeader } = good;
    expect((await send(noHeader)).status).toBe(403);
    expect((await send({ ...good, Origin: "https://evil.example" })).status).toBe(403);
    const { Origin: _o, ...noOrigin } = good;
    expect((await send(noOrigin)).status).toBe(403);
    expect((await send({ ...good, "Content-Type": "text/plain" })).status).toBe(403);
    expect(putsOn("main")).toHaveLength(0);
    expect((await send(good)).status).toBe(200);
  });
  it("accepts only POST on changes and only GET on the read endpoints", async () => {
    expect((await call("/panel/api/changes")).status).toBe(405);
    expect((await post("/panel/api/state", {})).status).toBe(405);
    expect((await call("/panel/api/nope")).status).toBe(404);
  });
  it("rejects malformed and unknown change bodies", async () => {
    const sha = await stockSha();
    for (const body of [
      { type: "set", project: "stock", sha, environment: "dev", flag: "opening_csv" },
      { type: "set", project: "Stock", sha, environment: "dev", flag: "opening_csv", enabled: true },
      { type: "set", project: "stock", sha: "x", environment: "dev", flag: "opening_csv", enabled: true },
      { type: "set", project: "stock", sha, environment: "dev", flag: "opening_csv", enabled: true, rollout: 101 },
      { type: "set", project: "stock", sha, environment: "dev", flag: "opening_csv", enabled: true, extra: 1 },
      { type: "rm -rf", project: "stock" },
      [],
    ]) {
      const res = await post("/panel/api/changes", body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    const bad = await call("/panel/api/changes", {
      method: "POST",
      body: "{",
      headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Switch-Panel": "1" },
    });
    expect(bad.status).toBe(400);
  });
});

describe("state", () => {
  it("reads flags live from main with blob SHAs, policies, and labelled pull requests", async () => {
    await signIn();
    gh.pulls.push({ number: 7, title: "x", head: "b", base: "main", labels: ["switch"], author: "bo" });
    gh.pulls.push({ number: 8, title: "other", head: "c", base: "main", labels: [], author: "bo" });
    gh.branches["main"]!["flags/bad.yaml"] = "project: bad\n";
    const res = await call("/panel/api/state");
    expect(res.status).toBe(200);
    const state = (await res.json()) as PanelState;
    expect(state.repository).toBe("plu-nz/ops.switch");
    expect(state.revision).toBe(gh.heads["main"]);
    expect(state.canPush).toBe(true);
    expect(state.environments).toEqual(INSTANCE.environments);
    expect(state.projects["stock"]).toEqual({
      sha: await stockSha(),
      environments: ["dev", "prod"],
      flags: {
        opening_csv: {
          description: "Export the opening stock as CSV",
          findings: ["ready_to_remove"],
          states: { dev: { enabled: true, rollout: 100 }, prod: { enabled: true, rollout: 100 } },
        },
        new_scanner: {
          description: "Scanner v2",
          findings: ["ready_to_remove"],
          states: { dev: { enabled: false, rollout: 100 }, prod: { enabled: false, rollout: 100 } },
        },
      },
    });
    expect(state.invalid.map((i) => i.file)).toEqual(["flags/bad.yaml"]);
    expect(state.pullRequests).toEqual([
      {
        number: 7,
        title: "x",
        url: "https://github.com/plu-nz/ops.switch/pull/7",
        author: "bo",
        createdAt: "2026-01-01T00:00:00Z",
        sha: "0".repeat(40),
        conflicting: false,
      },
    ]);
  });
  it("reports canPush false for a read-only user", async () => {
    await signIn();
    gh.push = false;
    expect(((await (await call("/panel/api/state")).json()) as PanelState).canPush).toBe(false);
  });
});

describe("changes", () => {
  beforeEach(async () => {
    await signIn();
  });
  it("commits a direct-environment toggle to main as the signed-in user", async () => {
    const before = await stockSha();
    const res = await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(200);
    const result = (await res.json()) as PanelChangeResult;
    expect(result.route).toBe("direct");
    expect(result.file).toBe("flags/stock.yaml");
    expect(result.pullRequest).toBeUndefined();
    const put = putsOn("main")[0];
    expect(put?.auth).toBe("Bearer ghu_1"); // the user's token, so GitHub authors the commit as the user
    expect(put?.body).toMatchObject({ message: "flags: set stock/dev/opening_csv enabled=false", branch: "main", sha: before });
    expect(gh.branches["main"]?.["flags/stock.yaml"]).toBe(STOCK.replace("dev: { enabled: true }\n    prod: { enabled: true }\n  new_scanner", "dev: { enabled: false }\n    prod: { enabled: true }\n  new_scanner"));
    expect(result.sha).toBe(await stockSha());
    expect(gh.pulls).toHaveLength(0);
  });
  it("includes rollout in the message", async () => {
    await change({ type: "set", environment: "dev", flag: "new_scanner", enabled: true, rollout: 40 });
    expect((putsOn("main")[0]?.body as { message: string }).message).toBe("flags: set stock/dev/new_scanner enabled=true rollout=40");
  });
  it("opens a labelled pull request for a pull-request environment", async () => {
    const res = await change({ type: "set", environment: "prod", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(200);
    const result = (await res.json()) as PanelChangeResult;
    expect(result.route).toBe("pull_request");
    expect(result.pullRequest).toMatchObject({ number: 1, branch: "switch/ana/20260304T050607089Z" });
    expect(putsOn("main")).toHaveLength(0);
    expect(putsOn("switch/ana/20260304T050607089Z")).toHaveLength(1);
    expect(gh.pulls).toEqual([
      { number: 1, title: "flags: set stock/prod/opening_csv enabled=false", head: "switch/ana/20260304T050607089Z", base: "main", labels: ["switch"], author: "ana" },
    ]);
    expect(gh.labels.has("switch")).toBe(true);
    expect(gh.branches["main"]?.["flags/stock.yaml"]).toBe(STOCK);
    expect(gh.branches["switch/ana/20260304T050607089Z"]?.["flags/stock.yaml"]).toContain("prod: { enabled: false }");
  });
  it("lets emergency_off turn a flag off directly in a pull-request environment", async () => {
    const res = await change({ type: "set", environment: "prod", flag: "opening_csv", enabled: false, route: "emergency_off" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as PanelChangeResult).route).toBe("direct");
    expect(putsOn("main")).toHaveLength(1);
    expect(gh.pulls).toHaveLength(0);
  });
  it("refuses emergency_off for turning on, for a rollout, or where it is not enabled", async () => {
    for (const body of [
      { environment: "prod", flag: "new_scanner", enabled: true, route: "emergency_off" },
      { environment: "prod", flag: "opening_csv", enabled: false, rollout: 10, route: "emergency_off" },
      { environment: "dev", flag: "opening_csv", enabled: false, route: "emergency_off" },
    ]) {
      expect((await change({ type: "set", ...body })).status).toBe(422);
    }
    expect(putsOn("main")).toHaveLength(0);
  });
  it("can force a pull request on a direct environment", async () => {
    const res = await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false, route: "pull_request" });
    expect(((await res.json()) as PanelChangeResult).route).toBe("pull_request");
    expect(putsOn("main")).toHaveLength(0);
  });
  it("answers 409 conflict for a stale blob SHA and writes nothing", async () => {
    const stale = await stockSha();
    gh.branches["main"]!["flags/stock.yaml"] = STOCK.replace("Scanner v2", "Scanner v3");
    const res = await post("/panel/api/changes", { type: "set", project: "stock", sha: stale, environment: "dev", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "conflict" });
    expect(gh.calls.some((c) => c.method === "PUT")).toBe(false);
  });
  it("answers 409 conflict when GitHub reports a concurrent update", async () => {
    gh.rejectMainPut = { status: 409, message: "flags/stock.yaml does not match abc" };
    const res = await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "conflict" });
  });
  it("offers the pull-request path when branch protection rejects the commit", async () => {
    gh.rejectMainPut = { status: 409, message: "Protected branch rules not configured for this ref: Changes must be made through a pull request." };
    const res = await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "branch_protected", fallback: "pull_request" });
    const retry = await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false, route: "pull_request" });
    expect(((await retry.json()) as PanelChangeResult).route).toBe("pull_request");
  });
  it("blocks deleting a flag that is on in any environment, with a clear problem", async () => {
    const res = await change({ type: "delete_flag", flag: "opening_csv" });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "invalid", problems: ['flag "opening_csv" is on in dev, prod; turn it off everywhere first'] });
    expect(gh.calls.some((c) => c.method === "PUT")).toBe(false);
  });
  it("deletes a flag that is off everywhere, through a pull request because prod requires one", async () => {
    const res = await change({ type: "delete_flag", flag: "new_scanner" });
    expect(res.status).toBe(200);
    const result = (await res.json()) as PanelChangeResult;
    expect(result.route).toBe("pull_request");
    const branch = result.pullRequest?.branch as string;
    expect(gh.branches[branch]?.["flags/stock.yaml"]).toBe(STOCK.slice(0, STOCK.indexOf("  new_scanner:")));
    expect((putsOn(branch)[0]?.body as { message: string }).message).toBe("flags: delete stock/new_scanner");
  });
  it("creates and describes flags, going direct when no environment needs a pull request", async () => {
    await boot({}, { ...INSTANCE, environments: { dev: { change: "direct", emergency_off: false }, prod: { change: "direct", emergency_off: false } } });
    await signIn();
    const created = await change({ type: "create_flag", flag: "new_ui", description: "New UI" });
    expect(created.status).toBe(200);
    expect(((await created.json()) as PanelChangeResult).route).toBe("direct");
    expect(gh.branches["main"]?.["flags/stock.yaml"]).toContain('  new_ui:\n    description: "New UI"\n    dev: { enabled: false }\n    prod: { enabled: false }');
    expect((putsOn("main")[0]?.body as { message: string }).message).toBe("flags: create stock/new_ui");
    const described = await change({ type: "describe_flag", flag: "new_ui", description: "Newer UI" });
    expect(described.status).toBe(200);
    expect(gh.branches["main"]?.["flags/stock.yaml"]).toContain('description: "Newer UI"');
    expect((putsOn("main")[1]?.body as { message: string }).message).toBe("flags: describe stock/new_ui");
  });
  it("validates before committing: duplicate flag, bad description, unknown environment, no-op", async () => {
    for (const [body, problem] of [
      [{ type: "create_flag", flag: "opening_csv", description: "x" }, /already exists/],
      [{ type: "create_flag", flag: "ok_flag", description: "" }, /description/],
      [{ type: "create_flag", flag: "ok_flag", description: "x", states: { qa: { enabled: true } } }, /unknown environment/],
      [{ type: "set", environment: "qa", flag: "opening_csv", enabled: true }, /unknown environment/],
      [{ type: "set", environment: "dev", flag: "missing", enabled: true }, /./],
      [{ type: "set", environment: "dev", flag: "opening_csv", enabled: true }, /no change/],
      [{ type: "describe_flag", flag: "missing", description: "x" }, /unknown flag/],
    ] as [Record<string, unknown>, RegExp][]) {
      const res = await change(body);
      expect(res.status, JSON.stringify(body)).toBe(422);
      expect(JSON.stringify(await res.json())).toMatch(problem);
    }
    expect(gh.calls.some((c) => c.method === "PUT")).toBe(false);
  });
  it("answers 404 for an unknown project file", async () => {
    expect((await post("/panel/api/changes", { type: "describe_flag", project: "nope", sha: "a".repeat(40), flag: "x", description: "y" })).status).toBe(404);
  });
  it("creates a project only through a pull request, with the configured environments", async () => {
    const res = await post("/panel/api/changes", { type: "create_project", project: "shop" });
    expect(res.status).toBe(200);
    const result = (await res.json()) as PanelChangeResult;
    expect(result.route).toBe("pull_request");
    expect(gh.branches[result.pullRequest?.branch as string]?.["flags/shop.yaml"]).toBe("project: shop\nenvironments: [dev, prod]\nflags: {}\n");
    expect(gh.pulls[0]?.title).toBe("flags: create project shop");
    expect(gh.pulls[0]?.labels).toEqual(["switch"]);
    expect(putsOn("main")).toHaveLength(0);
    // An existing project cannot be created again.
    expect((await post("/panel/api/changes", { type: "create_project", project: "stock" })).status).toBe(409);
  });
  it("refuses a user without push permission", async () => {
    gh.push = false;
    const res = await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(403);
    expect(gh.calls.some((c) => c.method === "PUT")).toBe(false);
  });
  it("tolerates a label that cannot be added", async () => {
    gh.labels.add("switch");
    const real = gh.fetch;
    gh.fetch = async (i, init) => (String(i).includes("/issues/") ? new Response('{"message":"no"}', { status: 403 }) : real(i, init));
    worker = createSwitchWorker(SNAPSHOT, { instance: INSTANCE, fetch: gh.fetch, now: () => clock });
    const res = await change({ type: "set", environment: "prod", flag: "opening_csv", enabled: false });
    expect(res.status).toBe(200);
  });
});

describe("deploys", () => {
  beforeEach(async () => {
    await signIn();
  });
  it("returns the latest deploy run for a commit and whether it is live", async () => {
    gh.runs.push({ id: 5, status: "completed", conclusion: "success", html_url: "https://github.com/x/runs/5", created_at: "2026-01-01T00:00:00Z", head_sha: REV });
    const res = await call(`/panel/api/deploys?sha=${REV}`);
    expect(res.status).toBe(200);
    expect((await res.json()) as PanelDeploys).toEqual({
      sha: REV,
      live: true,
      run: { id: 5, status: "completed", conclusion: "success", url: "https://github.com/x/runs/5", createdAt: "2026-01-01T00:00:00Z" },
    });
    const other = "f".repeat(40);
    expect(await (await call(`/panel/api/deploys?sha=${other}`)).json()).toEqual({ sha: other, live: false, run: null });
  });
  it("requires a full lowercase commit SHA", async () => {
    expect((await call("/panel/api/deploys")).status).toBe(400);
    expect((await call("/panel/api/deploys?sha=main")).status).toBe(400);
    expect((await call("/panel/api/deploys?sha=ABC")).status).toBe(400);
  });
});

describe("single-page app", () => {
  it("serves the built app with a strict CSP and no cookies", async () => {
    const res = await call("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const csp = res.headers.get("Content-Security-Policy") as string;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Set-Cookie")).toBeNull();
    const html = await res.text();
    expect(html).toMatch(/<script type="module"[^>]* src="\/panel\/assets\/index-[\w-]+\.js">/);
    expect(html).not.toMatch(/<script(?![^>]* src=)/); // no inline script
    expect(html).not.toMatch(/\sstyle=|<style/); // no inline style
    for (const [, path] of html.matchAll(/(?:src|href)="(\/panel\/assets\/[^"]+)"/g)) {
      const asset = await call(path as string);
      expect(asset.status).toBe(200);
      expect(asset.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    }
  });
  it("serves injected assets, immutable under /panel/assets/", async () => {
    await boot({
      assets: {
        "/": { contentType: "text/html; charset=utf-8", body: "<!doctype html><script type=module src=/panel/assets/app.js></script>" },
        "/panel/assets/app.js": { contentType: "text/javascript; charset=utf-8", body: "export {}" },
      },
    });
    const js = await call("/panel/assets/app.js");
    expect(js.status).toBe(200);
    expect(js.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(js.headers.get("Content-Security-Policy")).toContain("script-src 'self'");
    expect(await js.text()).toBe("export {}");
    expect((await call("/panel/assets/app.js", { method: "HEAD" })).status).toBe(200);
    expect((await call("/panel/assets/app.js", { method: "POST" })).status).toBe(405);
    expect((await call("/panel/assets/missing.js")).status).toBe(404);
  });
  it("keeps JSON 404s for unknown paths", async () => {
    for (const path of ["/nope", "/panel", "/panel/", "/panel/auth/nope", "/panel/other"]) {
      const res = await call(path);
      expect(res.status, path).toBe(404);
      expect(await res.json()).toEqual({ error: "not_found" });
    }
  });
  it("leaves / and /panel/ at 404 when no panel is configured", async () => {
    const plain = createSwitchWorker(SNAPSHOT);
    for (const path of ["/", "/panel/assets/app.js", "/panel/api/session", "/panel/auth/login"]) {
      const res = await plain.fetch(new Request(ORIGIN + path), SECRETS);
      expect(res.status, path).toBe(404);
      expect(await res.json()).toEqual({ error: "not_found" });
    }
  });
});

describe("configuration", () => {
  it("rejects invalid instance data when the Worker is built", () => {
    for (const bad of [
      null,
      { ...INSTANCE, schemaVersion: 2 },
      { ...INSTANCE, repository: "no-slash" },
      { ...INSTANCE, address: "http://switch.plu.nz" },
      { ...INSTANCE, address: `${ORIGIN}/path` },
      { ...INSTANCE, environments: { dev: { change: "push", emergency_off: false } } },
    ]) {
      expect(() => createSwitchWorker(SNAPSHOT, { instance: bad })).toThrow(/invalid instance data/);
    }
  });
  it("works through createSwitchApp with its own secret resolver", async () => {
    const app = createSwitchApp(SNAPSHOT, { secret: (name) => SECRETS[name], panel: { instance: INSTANCE, fetch: gh.fetch } });
    const res = await app.request(ORIGIN + "/panel/auth/login");
    expect(res.status).toBe(302);
  });
});

describe("key lists in the panel", () => {
  const LISTED = `project: stock
environments: [dev, prod]
flags:
  opening_csv:
    description: "Export the opening stock as CSV"
    dev: { enabled: true, allow: [alice, carol], deny: [mallory] }
    prod:
      enabled: true
      allow:
        - alice
  new_scanner:
    description: "Scanner v2"
    dev: { enabled: false, rollout: 10, deny: [mallory] }
    prod: { enabled: false }
`;
  const file = () => gh.branches["main"]?.["flags/stock.yaml"] as string;

  it("shows the number of keys of each list, never the keys", async () => {
    gh.branches["main"] = { "flags/stock.yaml": LISTED };
    await signIn();
    const res = await call("/panel/api/state");
    const state = (await res.json()) as PanelState;
    expect(state.projects["stock"]?.flags["opening_csv"]?.states).toEqual({
      dev: { enabled: true, rollout: 100, allow: 2, deny: 1 },
      prod: { enabled: true, rollout: 100, allow: 1 },
    });
    expect(state.projects["stock"]?.flags["new_scanner"]?.states["prod"]).toEqual({ enabled: false, rollout: 100 });
    expect(JSON.stringify(state)).not.toMatch(/alice|carol|mallory/);
  });

  it("keeps the lists when it changes enabled and rollout, in flow and block style", async () => {
    gh.branches["main"] = { "flags/stock.yaml": LISTED };
    await signIn();
    expect((await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false, rollout: 30 })).status).toBe(200);
    expect(file()).toContain("allow: [alice, carol]");
    expect(file()).toContain("deny: [mallory]");
    expect(file()).toContain("enabled: false");
    expect(file()).toContain("rollout: 30");
    const sha = await stockSha();
    // prod is a block mapping with a block list; prod is a pull request environment, so use the emergency route.
    expect((await post("/panel/api/changes", { project: "stock", sha, type: "set", environment: "prod", flag: "opening_csv", enabled: false, route: "emergency_off" })).status).toBe(200);
    expect(file()).toMatch(/prod:\n {6}enabled: false\n {6}allow:\n {8}- alice\n/);
    // A new rollout key goes in front of the list in a block mapping too.
    expect((await post("/panel/api/changes", { project: "stock", sha: await stockSha(), type: "set", environment: "prod", flag: "opening_csv", rollout: 40, route: "pull_request" })).status).toBe(200);
    const branchFile = gh.branches[gh.pulls[0]?.head as string]?.["flags/stock.yaml"] as string;
    expect(branchFile).toMatch(/prod:\n {6}rollout: 40\n {6}enabled: false\n {6}allow:\n {8}- alice\n/);
  });

  it("keeps the lists of other flags when it creates, describes, and deletes flags", async () => {
    gh.branches["main"] = { "flags/stock.yaml": LISTED };
    await signIn();
    // dev is direct, prod is a pull request: a flag with both environments goes through a pull request.
    const described = await change({ type: "describe_flag", flag: "opening_csv", description: "Export CSV", route: "pull_request" });
    expect(described.status, JSON.stringify(await described.clone().json())).toBe(200);
    const pr1 = gh.branches[gh.pulls[0]?.head as string]?.["flags/stock.yaml"] as string;
    expect(pr1).toContain("allow: [alice, carol]");
    clock += 1000;
    const created = await change({ type: "create_flag", flag: "extra", description: "Extra" });
    expect(created.status, JSON.stringify(await created.clone().json())).toBe(200);
    const pr2 = gh.branches[gh.pulls[1]?.head as string]?.["flags/stock.yaml"] as string;
    expect(pr2).toContain("deny: [mallory]");
    expect(pr2).toContain("extra:");
    clock += 1000;
    const deleted = await change({ type: "delete_flag", flag: "new_scanner" });
    expect(deleted.status, JSON.stringify(await deleted.clone().json())).toBe(200);
    const pr3 = gh.branches[gh.pulls[2]?.head as string]?.["flags/stock.yaml"] as string;
    expect(pr3).toContain("allow: [alice, carol]");
    expect(pr3).not.toContain("new_scanner");
  });
});

describe("lifecycle and segments in the panel", () => {
  const SEGMENTED = `# Stock flags
project: stock
environments: [dev, prod]
segments:
  # Pilot stores.
  beta_testers:
    description: Pilot stores.
    keys: [k_9f2a, k_77c1]
  idle:
    description: Not used.
    keys: [k_1]
flags:
  opening_csv:
    description: "Export CSV"
    lifetime: temporary
    expires: 2026-03-03   # review
    dev: { enabled: true, rollout: 50 }
    prod: { enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01], deny: [k_zz] }
  kill_switch:
    description: "Kill switch"
    lifetime: permanent
    dev: { enabled: true }
    prod: { enabled: true }
  plain:
    description: "Plain"
    dev: { enabled: true, rollout: 10 }
    prod: { enabled: true, rollout: 10 }
`;
  const file = () => gh.branches["main"]?.["flags/stock.yaml"] as string;
  // Both environments commit directly here, so each change lands on main and the next one builds on it.
  beforeEach(async () => {
    await boot({}, { ...INSTANCE, environments: { dev: { change: "direct", emergency_off: false }, prod: { change: "direct", emergency_off: false } } });
    gh.branches["main"] = { "flags/stock.yaml": SEGMENTED };
  });

  it("reports lifetime, expiry, findings, segment names and counts (UTC clock), never the keys", async () => {
    await signIn();
    const state = (await (await call("/panel/api/state")).json()) as PanelState;
    const flags = state.projects["stock"]?.flags;
    expect(flags?.["opening_csv"]).toMatchObject({ lifetime: "temporary", expires: "2026-03-03", findings: ["expired"] });
    expect(flags?.["kill_switch"]).toEqual({ description: "Kill switch", lifetime: "permanent", findings: [], states: { dev: { enabled: true, rollout: 100 }, prod: { enabled: true, rollout: 100 } } });
    expect(flags?.["plain"]?.lifetime).toBeUndefined();
    expect(flags?.["plain"]?.findings).toEqual([]);
    expect(flags?.["opening_csv"]?.states["prod"]).toEqual({ enabled: true, rollout: 0, allow: 3, deny: 1, allowSegments: ["beta_testers"] });
    expect(state.projects["stock"]?.segments).toEqual({
      beta_testers: { description: "Pilot stores.", keys: 2, used: true },
      idle: { description: "Not used.", keys: 1, used: false },
    });
    expect(JSON.stringify(state)).not.toMatch(/k_9f2a|k_aa01|k_zz/);
    // One day earlier the same flag is not expired yet.
    clock = Date.parse("2026-03-03T23:59:59Z");
    const earlier = (await (await call("/panel/api/state")).json()) as PanelState;
    expect(earlier.projects["stock"]?.flags["opening_csv"]?.findings).toEqual([]);
  });

  it("leaves segments and references byte for byte after a toggle and a rollout change", async () => {
    await signIn();
    expect((await change({ type: "set", environment: "dev", flag: "opening_csv", enabled: false })).status).toBe(200);
    expect(file()).toBe(SEGMENTED.replace("dev: { enabled: true, rollout: 50 }", "dev: { enabled: false, rollout: 50 }"));
    expect((await change({ type: "set", environment: "dev", flag: "opening_csv", rollout: 60 })).status).toBe(200);
    expect(file()).toContain("dev: { enabled: false, rollout: 60 }");
    expect(file()).toContain('prod: { enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01], deny: [k_zz] }');
    expect(file()).toContain("  # Pilot stores.\n  beta_testers:\n    description: Pilot stores.\n    keys: [k_9f2a, k_77c1]\n");
    expect(file()).toContain("expires: 2026-03-03   # review");
  });

  it("creates a flag with lifetime and expires", async () => {
    await signIn();
    const res = await change({ type: "create_flag", flag: "fresh", description: "Fresh", lifetime: "temporary", expires: "2027-05-01" });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    const text = file();
    expect(text).toContain('  fresh:\n    description: "Fresh"\n    lifetime: temporary\n    expires: 2027-05-01\n');
    expect(text).toContain("@beta_testers");
  });

  it("edits lifetime and expires through describe_flag, in place, and removes them with null", async () => {
    await signIn();
    expect((await change({ type: "describe_flag", flag: "opening_csv", description: "Export CSV", expires: "2027-01-01" })).status).toBe(200);
    expect(file()).toContain("expires: 2027-01-01   # review");
    expect(file()).toContain("lifetime: temporary");
    // plain has none: lifetime then expires are inserted after the description.
    const added = await change({ type: "describe_flag", flag: "plain", description: "Plain", lifetime: "temporary", expires: "2027-02-03" });
    expect(added.status, JSON.stringify(await added.clone().json())).toBe(200);
    expect(file()).toContain('  plain:\n    description: "Plain"\n    lifetime: temporary\n    expires: 2027-02-03\n    dev:');
    const removed = await change({ type: "describe_flag", flag: "plain", description: "Plain", lifetime: null, expires: null });
    expect(removed.status).toBe(200);
    expect(file()).toContain('  plain:\n    description: "Plain"\n    dev:');
    expect(file()).toContain("@beta_testers");
  });

  it("refuses an invalid lifecycle: expires without temporary, an impossible date, a bad value", async () => {
    await signIn();
    const a = await change({ type: "describe_flag", flag: "kill_switch", description: "Kill switch", expires: "2027-01-01" });
    expect(a.status).toBe(422);
    expect(((await a.json()) as { problems: string[] }).problems.join()).toContain("only with lifetime: temporary");
    const b = await change({ type: "describe_flag", flag: "opening_csv", description: "Export CSV", expires: "2027-02-30" });
    expect(b.status).toBe(422);
    expect((await change({ type: "describe_flag", flag: "plain", description: "Plain", lifetime: "forever" })).status).toBe(400);
    expect((await change({ type: "create_flag", flag: "bad", description: "x", lifetime: null })).status).toBe(400);
    expect((await change({ type: "create_flag", flag: "bad", description: "x", expires: "tomorrow" })).status).toBe(400);
    expect(file()).toBe(SEGMENTED);
  });
});
