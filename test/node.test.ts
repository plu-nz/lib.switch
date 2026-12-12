/// <reference types="node" />
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { generateToken } from "../src/compiler/token.js";
import { run, type CliIo } from "../src/compiler/run.js";
import type { Snapshot } from "../src/contract.js";
import { createSwitchNodeServer, githubAuthFromEnv, type SwitchNodeServer } from "../src/runtimes/node/index.js";
import { runConformance } from "./conformance.js";

const instance = {
  schemaVersion: 1,
  repository: "plu-nz/ops.switch",
  address: "https://switch.plu.nz",
  environments: { dev: { change: "direct", emergency_off: false } },
};

const REV_A = "a".repeat(40);
const REV_B = "b".repeat(40);
const snap = (revision: string, enabled: boolean): Snapshot => ({
  schemaVersion: 2,
  revision,
  projects: { stock: { environments: { prod: { opening_csv: { enabled, rollout: 100 } } } } },
});

// The conformance suite passes the secrets of each call as `env`; a fixed snapshot needs no polling.
function adapter(name: string, panel: boolean) {
  runConformance({
    name,
    create: (snapshot) =>
      createSwitchNodeServer({ source: { snapshot }, ...(panel ? { panel: { instance, assets: {} } } : {}) }),
  });
}
adapter("node", false);
// With an empty asset map the panel serves no page, so "/" and "/panel/" stay 404 as on Cloudflare.
adapter("node with panel", true);

describe("node server", () => {
  const dirs: string[] = [];
  const servers: SwitchNodeServer[] = [];
  afterEach(async () => {
    await Promise.all(servers.splice(0).map((s) => s.close()));
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const tmp = () => {
    const d = mkdtempSync(join(tmpdir(), "switch-node-"));
    dirs.push(d);
    return d;
  };

  async function auth() {
    const t = await generateToken("stock", "prod");
    return { header: { Authorization: `Bearer ${t.token}` }, env: { [t.secretName]: t.hash } };
  }

  it("serves over HTTP, reading secrets from the env it is given", async () => {
    const { header, env } = await auth();
    const server = await createSwitchNodeServer({ source: { snapshot: snap(REV_A, true) }, env, port: 0 });
    servers.push(server);
    const { port } = await server.listen();
    const health = await fetch(`http://127.0.0.1:${port}/healthz`);
    expect(await health.json()).toEqual({ ok: true, revision: REV_A });
    const flags = await fetch(`http://127.0.0.1:${port}/v1/flags`, { headers: header });
    expect(flags.status).toBe(200);
    expect(await flags.json()).toEqual({ flags: { opening_csv: true }, revision: REV_A });
    expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(404);
  });

  it("reads secrets from process.env by default", async () => {
    const t = await generateToken("stock", "prod");
    process.env[t.secretName] = t.hash;
    try {
      const server = await createSwitchNodeServer({ source: { snapshot: snap(REV_A, true) } });
      const res = await server.fetch(new Request("https://s.example/v1/flags", { headers: { Authorization: `Bearer ${t.token}` } }));
      expect(res.status).toBe(200);
    } finally {
      delete process.env[t.secretName];
    }
  });

  it("goes live with a changed file and keeps the last good snapshot when the file breaks", async () => {
    const { header, env } = await auth();
    const file = join(tmp(), "snapshot.json");
    writeFileSync(file, JSON.stringify(snap(REV_A, true)));
    const errors: string[] = [];
    const server = await createSwitchNodeServer({ source: { file }, env, onError: (e) => errors.push(e.message) });
    const body = async () => (await (await server.fetch(new Request("https://s.example/v1/flags", { headers: header }), env)).json()) as { flags: Record<string, boolean>; revision: string };
    expect(await body()).toEqual({ flags: { opening_csv: true }, revision: REV_A });
    expect(await server.refresh()).toBe(false);
    writeFileSync(file, JSON.stringify(snap(REV_B, false)));
    expect(await server.refresh()).toBe(true);
    expect(await body()).toEqual({ flags: { opening_csv: false }, revision: REV_B });
    writeFileSync(file, "{ not json");
    expect(await server.refresh()).toBe(false);
    writeFileSync(file, JSON.stringify({ schemaVersion: 2, revision: "nope", projects: {} }));
    expect(await server.refresh()).toBe(false);
    expect(errors).toHaveLength(2);
    expect(server.revision()).toBe(REV_B);
    expect((await body()).revision).toBe(REV_B);
  });

  it("fails at start when the first snapshot is missing or invalid", async () => {
    await expect(createSwitchNodeServer({ source: { file: join(tmp(), "none.json") } })).rejects.toThrow();
    expect(() => createSwitchNodeServer({ source: { snapshot: { schemaVersion: 9 } } })).toThrow(/invalid snapshot/);
    const file = join(tmp(), "bad.json");
    writeFileSync(file, "{}");
    await expect(createSwitchNodeServer({ source: { file } })).rejects.toThrow(/invalid snapshot/);
  });

  it("polls a GitHub branch with an ETag, keeping the last good snapshot on errors", async () => {
    const { header, env } = await auth();
    let current = { text: JSON.stringify(snap(REV_A, true)), etag: '"one"' };
    let failing = false;
    const calls: { url: string; auth: string | undefined; inm: string | undefined }[] = [];
    const ghFetch = async (url: string, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      calls.push({ url, auth: h.get("Authorization") ?? undefined, inm: h.get("If-None-Match") ?? undefined });
      if (failing) return new Response("boom", { status: 500 });
      if (h.get("If-None-Match") === current.etag) return new Response(null, { status: 304 });
      return new Response(current.text, { status: 200, headers: { ETag: current.etag } });
    };
    const errors: string[] = [];
    const server = await createSwitchNodeServer({
      source: { github: { repository: "plu-nz/ops.switch", token: "ghs_secret", fetch: ghFetch } },
      env,
      onError: (e) => errors.push(e.message),
    });
    expect(calls[0]?.url).toBe("https://api.github.com/repos/plu-nz/ops.switch/contents/snapshot.json?ref=switch-snapshot");
    expect(calls[0]?.auth).toBe("Bearer ghs_secret");
    expect(await server.refresh()).toBe(false);
    expect(calls[1]?.inm).toBe('"one"');
    current = { text: JSON.stringify(snap(REV_B, false)), etag: '"two"' };
    expect(await server.refresh()).toBe(true);
    const flags = async () => (await server.fetch(new Request("https://s.example/v1/flags", { headers: header }), env)).json();
    expect(await flags()).toEqual({ flags: { opening_csv: false }, revision: REV_B });
    failing = true;
    expect(await server.refresh()).toBe(false);
    expect(errors).toEqual(["GitHub: HTTP 500 for plu-nz/ops.switch@switch-snapshot:snapshot.json"]);
    expect(errors.join()).not.toContain("ghs_secret");
    expect(await flags()).toEqual({ flags: { opening_csv: false }, revision: REV_B });
  });

  describe("GitHub reader shared with the backend SDK", () => {
    const pem = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs1", format: "pem" }) as string;
    const text = JSON.stringify(snap(REV_A, true));
    function gh(onContents: (h: Headers, n: number) => Response) {
      const calls: { path: string; method: string; auth: string | null; inm: string | null }[] = [];
      let contents = 0;
      const fetcher = async (url: string, init?: RequestInit) => {
        const u = new URL(url);
        const h = new Headers(init?.headers);
        calls.push({ path: u.pathname, method: init?.method ?? "GET", auth: h.get("authorization"), inm: h.get("if-none-match") });
        if (u.pathname === "/repos/plu-nz/ops.switch/installation") return Response.json({ id: 7 });
        if (u.pathname === "/app/installations/7/access_tokens") {
          return Response.json({ token: `ghs_app${calls.length}`, expires_at: new Date(Date.now() + 3_600_000).toISOString() }, { status: 201 });
        }
        contents += 1;
        return onContents(h, contents);
      };
      return { fetcher, calls };
    }
    it("authenticates as a GitHub App, then sends the installation token with the ETag", async () => {
      const g = gh((h) =>
        h.get("authorization") === "Bearer ghs_app2" && h.get("if-none-match") === '"e1"'
          ? new Response(null, { status: 304 })
          : new Response(h.get("authorization") === "Bearer ghs_app2" ? text : "", {
              status: h.get("authorization") === "Bearer ghs_app2" ? 200 : 401,
              headers: { ETag: '"e1"' },
            }),
      );
      const server = await createSwitchNodeServer({
        source: { github: { repository: "plu-nz/ops.switch", app: { appId: "Iv1.abc", privateKey: pem }, fetch: g.fetcher } },
        env: {},
      });
      expect(server.revision()).toBe(REV_A);
      expect(await server.refresh()).toBe(false);
      expect(g.calls.map((c) => c.path)).toEqual([
        "/repos/plu-nz/ops.switch/installation",
        "/app/installations/7/access_tokens",
        "/repos/plu-nz/ops.switch/contents/snapshot.json",
        "/repos/plu-nz/ops.switch/contents/snapshot.json",
      ]);
      expect(g.calls[3]?.inm).toBe('"e1"');
      expect(g.calls[3]?.auth).toBe("Bearer ghs_app2");
    });
    it("takes the App from the environment, and rejects a token together with an App", async () => {
      const g = gh(() => new Response(text, { status: 200 }));
      const env = { SWITCH_GITHUB_APP_ID: "123", SWITCH_GITHUB_APP_PRIVATE_KEY: pem, SWITCH_GITHUB_APP_INSTALLATION_ID: "7" };
      const server = await createSwitchNodeServer({ source: { github: { repository: "plu-nz/ops.switch", fetch: g.fetcher } }, env });
      expect(server.revision()).toBe(REV_A);
      expect(g.calls.map((c) => c.path)[0]).toBe("/app/installations/7/access_tokens");
      expect(() => githubAuthFromEnv({ ...env, SWITCH_GITHUB_TOKEN: "t" })).toThrow(/not both/);
      expect(githubAuthFromEnv({ SWITCH_GITHUB_TOKEN: "t" })).toEqual({ token: "t" });
      expect(githubAuthFromEnv({})).toEqual({});
      expect(() => githubAuthFromEnv({ SWITCH_GITHUB_APP_PRIVATE_KEY: pem })).toThrow(/APP_ID/);
      const file = join(tmp(), "key.pem");
      writeFileSync(file, pem);
      expect(githubAuthFromEnv({ SWITCH_GITHUB_APP_ID: "1", SWITCH_GITHUB_APP_PRIVATE_KEY_FILE: file }).app?.privateKey).toBe(pem);
      expect(() => githubAuthFromEnv({ SWITCH_GITHUB_APP_ID: "1", SWITCH_GITHUB_APP_PRIVATE_KEY_FILE: join(tmp(), "none") })).toThrow(/cannot read/);
      expect(() =>
        createSwitchNodeServer({ source: { github: { repository: "plu-nz/ops.switch", token: "t", app: { appId: 1, privateKey: pem } } } }),
      ).toThrow(/not both/);
    });
    it("re-mints the installation token once after a 401", async () => {
      let revoked = true;
      const g = gh((h) => {
        if (revoked && h.get("authorization") === "Bearer ghs_app1") {
          revoked = false;
          return new Response("", { status: 401 });
        }
        return new Response(text, { status: 200 });
      });
      await createSwitchNodeServer({
        source: { github: { repository: "plu-nz/ops.switch", app: { appId: 1, privateKey: pem, installationId: 7 }, fetch: g.fetcher } },
      });
      expect(g.calls.filter((c) => c.path.endsWith("/access_tokens"))).toHaveLength(2);
    });
    for (const [label, init] of [
      ["429 with Retry-After", { status: 429, headers: { "retry-after": "2" } }],
      ["403 secondary limit", { status: 403 }],
    ] as const) {
      it(`backs off after a ${label} instead of polling at the fixed interval`, async () => {
        let limited = false;
        const g = gh(() => (limited ? new Response("slow down", init) : new Response(text, { status: 200 })));
        const errors: Error[] = [];
        const server = await createSwitchNodeServer({
          source: { github: { repository: "plu-nz/ops.switch", token: "ghp_secret", fetch: g.fetcher } },
          port: 0,
          pollIntervalMs: 20,
          onError: (e) => errors.push(e),
        });
        servers.push(server);
        await server.listen();
        limited = true;
        await new Promise((r) => setTimeout(r, 400));
        // One failed poll, then the wait of at least a second (or a minute); a fixed 20 ms timer would have made ~20.
        expect(g.calls).toHaveLength(2);
        expect(errors).toHaveLength(1);
        expect(errors[0]?.message).toContain("HTTP");
        expect(errors[0]?.message).not.toContain("ghp_secret");
        expect(server.revision()).toBe(REV_A);
      });
    }
    it("keeps the fixed interval while the answers are 304", async () => {
      const g = gh((h) => (h.get("if-none-match") ? new Response(null, { status: 304 }) : new Response(text, { status: 200, headers: { ETag: '"x"' } })));
      const server = await createSwitchNodeServer({
        source: { github: { repository: "plu-nz/ops.switch", fetch: g.fetcher } },
        port: 0,
        pollIntervalMs: 20,
      });
      servers.push(server);
      await server.listen();
      await new Promise((r) => setTimeout(r, 300));
      expect(g.calls.length).toBeGreaterThan(5);
      expect(g.calls.every((c) => c.auth === null)).toBe(true);
    });
  });
  it("polls on a timer once listening", async () => {
    const file = join(tmp(), "snapshot.json");
    writeFileSync(file, JSON.stringify(snap(REV_A, true)));
    const server = await createSwitchNodeServer({ source: { file }, env: {}, port: 0, pollIntervalMs: 20 });
    servers.push(server);
    await server.listen();
    writeFileSync(file, JSON.stringify(snap(REV_B, true)));
    await expect.poll(() => server.revision(), { timeout: 2000 }).toBe(REV_B);
  });
});

describe("switch serve", () => {
  function io(env: Record<string, string>, signal: AbortSignal, cwd: string) {
    let err = "";
    const cli: CliIo = { stdout: () => {}, stderr: (t) => void (err += t), env, cwd, signal };
    return { cli, err: () => err };
  }

  it("serves a snapshot file until the signal, with and without the panel", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-serve-"));
    try {
      writeFileSync(join(dir, "snapshot.json"), JSON.stringify(snap(REV_A, true)));
      writeFileSync(join(dir, "instance.json"), JSON.stringify(instance));
      for (const panel of [false, true]) {
        const ctl = new AbortController();
        const { cli, err } = io({}, ctl.signal, dir);
        const code = run(["serve", "--snapshot", "snapshot.json", "--port", "0", ...(panel ? ["--panel"] : [])], cli);
        await expect.poll(err).toMatch(/serving revision a{40} on http:\/\/127\.0\.0\.1:\d+/);
        expect(err().includes("panel on")).toBe(panel);
        ctl.abort();
        expect(await code).toBe(0);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects bad arguments", async () => {
    const ctl = new AbortController();
    const { cli } = io({}, ctl.signal, tmpdir());
    expect(await run(["serve"], cli)).toBe(2);
    expect(await run(["serve", "--snapshot", "a", "--github", "o/r"], cli)).toBe(2);
    expect(await run(["serve", "--snapshot", "a", "--port", "x"], cli)).toBe(2);
    expect(await run(["serve", "--snapshot", "a", "--branch", "b"], cli)).toBe(2);
    expect(await run(["serve", "--snapshot", "a", "--instance", "i"], cli)).toBe(2);
  });
});
