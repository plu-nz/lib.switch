/// <reference types="node" />
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run, type CliIo } from "../src/compiler/run.js";
import { sha256Hex } from "../src/rollout.js";

const CONFIG = `version: 1
repository: acme/flags
address: https://flags.example.co.uk
runtime: cloudflare
cloudflare:
  worker_name: acme-switch
  account_id_var: CF_ACCOUNT
environments:
  dev:
    change: direct
    emergency_off: false
  prod:
    change: pull_request
    emergency_off: true
`;

/** A tiny Cloudflare API: zones, one Worker with secrets. */
class FakeCloudflare {
  zones = new Set(["example.co.uk"]);
  workerExists = true;
  secrets = new Map<string, string>();
  calls: string[] = [];
  auth = new Set<string>();

  fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const u = new URL(url);
    const method = init.method ?? "GET";
    this.calls.push(`${method} ${u.pathname}${u.search}`);
    this.auth.add(String((init.headers as Record<string, string>)["Authorization"]));
    const ok = (result: unknown) => Response.json({ success: true, errors: [], result });
    if (u.pathname === "/client/v4/zones") {
      const name = u.searchParams.get("name") ?? "";
      expect(u.searchParams.get("account.id")).toBe("acct1");
      return ok(this.zones.has(name) ? [{ id: "z", name }] : []);
    }
    const m = /^\/client\/v4\/accounts\/acct1\/workers\/scripts\/acme-switch\/secrets$/.exec(u.pathname);
    if (!m) return Response.json({ success: false, errors: [{ message: "bad path" }] }, { status: 400 });
    if (!this.workerExists) {
      return Response.json({ success: false, errors: [{ code: 10007, message: "Worker not found" }] }, { status: 404 });
    }
    if (method === "GET") return ok([...this.secrets.keys()].map((name) => ({ name, type: "secret_text" })));
    const body = JSON.parse(String(init.body)) as { name: string; text: string; type: string };
    expect(body.type).toBe("secret_text");
    this.secrets.set(body.name, body.text);
    return ok({ name: body.name, type: body.type });
  };
}

function instance(): string {
  const dir = mkdtempSync(join(tmpdir(), "switch-prov-"));
  cpSync(new URL("./fixtures/flags/", import.meta.url), join(dir, "flags"), { recursive: true });
  writeFileSync(join(dir, "switch.config.yaml"), CONFIG);
  return dir;
}

function harness(cf: FakeCloudflare, extra: Partial<CliIo> = {}, env: Record<string, string> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const execs: { command: string; args: string[]; input: string | undefined }[] = [];
  const io = (cwd: string): CliIo => ({
    stdout: (t) => void out.push(t),
    stderr: (t) => void err.push(t),
    env: { CLOUDFLARE_API_TOKEN: "cf-secret-token", CLOUDFLARE_ACCOUNT_ID: "acct1", ...env },
    cwd,
    fetch: cf.fetch,
    exec: (command, args, input) => {
      execs.push({ command, args, input });
      return { status: 1, stdout: "" };
    },
    ...extra,
  });
  return { out, err, execs, io, text: () => out.join(""), errText: () => err.join("") };
}

describe("switch provision (mocked Cloudflare API)", () => {
  it("sets one hash secret per project and environment and prints the tokens once", async () => {
    const dir = instance();
    const cf = new FakeCloudflare();
    const h = harness(cf);
    expect(await run(["provision", "--no-github"], h.io(dir))).toBe(0);
    // fixtures: shop/prod, stock/dev, stock/prod
    expect([...cf.secrets.keys()].sort()).toEqual([
      "SWITCH_TOKEN_SHOP_PROD",
      "SWITCH_TOKEN_STOCK_DEV",
      "SWITCH_TOKEN_STOCK_PROD",
    ]);
    const printed = [...h.text().matchAll(/\s(SWITCH_TOKEN_\w+)\s+(swt_[A-Za-z0-9_-]{43})/g)];
    expect(printed).toHaveLength(3);
    for (const [, name, token] of printed) {
      expect(cf.secrets.get(name as string)).toBe(await sha256Hex(token as string));
    }
    // zone lookup walked from the longest candidate down to the zone
    expect(cf.calls.slice(0, 2)).toEqual([
      "GET /client/v4/zones?name=flags.example.co.uk&account.id=acct1",
      "GET /client/v4/zones?name=example.co.uk&account.id=acct1",
    ]);
    expect([...cf.auth]).toEqual(["Bearer cf-secret-token"]);
    expect(h.text()).not.toContain("cf-secret-token");
  });

  it("is idempotent: a second run changes nothing and prints no tokens", async () => {
    const dir = instance();
    const cf = new FakeCloudflare();
    expect(await run(["provision", "--no-github"], harness(cf).io(dir))).toBe(0);
    const before = new Map(cf.secrets);
    const h = harness(cf);
    cf.calls.length = 0;
    expect(await run(["provision", "--no-github"], h.io(dir))).toBe(0);
    expect(cf.secrets).toEqual(before);
    expect(cf.calls.some((c) => c.startsWith("PUT"))).toBe(false);
    expect(h.text()).not.toMatch(/swt_/);
    expect(h.text()).toContain("Nothing to do");
  });

  it("--rotate replaces only the named pair and prints its new token", async () => {
    const dir = instance();
    const cf = new FakeCloudflare();
    await run(["provision", "--no-github"], harness(cf).io(dir));
    const before = new Map(cf.secrets);
    const h = harness(cf);
    expect(await run(["provision", "--no-github", "--rotate", "stock/prod"], h.io(dir))).toBe(0);
    expect(cf.secrets.get("SWITCH_TOKEN_STOCK_PROD")).not.toBe(before.get("SWITCH_TOKEN_STOCK_PROD"));
    expect(cf.secrets.get("SWITCH_TOKEN_STOCK_DEV")).toBe(before.get("SWITCH_TOKEN_STOCK_DEV"));
    expect(cf.secrets.get("SWITCH_TOKEN_SHOP_PROD")).toBe(before.get("SWITCH_TOKEN_SHOP_PROD"));
    expect([...h.text().matchAll(/swt_/g)]).toHaveLength(1);
    const token = /(swt_[A-Za-z0-9_-]{43})/.exec(h.text())?.[1] as string;
    expect(cf.secrets.get("SWITCH_TOKEN_STOCK_PROD")).toBe(await sha256Hex(token));
  });

  it("rejects --rotate for an unknown pair before any API call", async () => {
    const cf = new FakeCloudflare();
    const h = harness(cf);
    expect(await run(["provision", "--no-github", "--rotate", "stock/nope"], h.io(instance()))).toBe(2);
    expect(cf.calls).toEqual([]);
  });

  it("fails when the zone is not in the account", async () => {
    const cf = new FakeCloudflare();
    cf.zones.clear();
    const h = harness(cf);
    expect(await run(["provision", "--no-github"], h.io(instance()))).toBe(1);
    expect(h.errText()).toContain("no zone for flags.example.co.uk");
    expect(cf.secrets.size).toBe(0);
  });

  it("stops with a clear message when the Worker does not exist yet", async () => {
    const cf = new FakeCloudflare();
    cf.workerExists = false;
    const h = harness(cf);
    expect(await run(["provision", "--no-github"], h.io(instance()))).toBe(1);
    expect(h.errText()).toContain('Worker "acme-switch" does not exist yet');
    expect(h.errText()).toContain("Push to main");
    expect(cf.calls.some((c) => c.startsWith("PUT"))).toBe(false);
    expect(h.text()).toContain("gh secret set CLOUDFLARE_API_TOKEN --repo acme/flags");
  });

  it("needs the API token and account ID, and never takes the token as an argument", async () => {
    const cf = new FakeCloudflare();
    const noToken = harness(cf, {}, { CLOUDFLARE_API_TOKEN: "" });
    expect(await run(["provision"], noToken.io(instance()))).toBe(2);
    const noAccount = harness(cf, {}, { CLOUDFLARE_ACCOUNT_ID: "" });
    expect(await run(["provision"], noAccount.io(instance()))).toBe(2);
    const viaFlag = harness(cf, {}, { CLOUDFLARE_ACCOUNT_ID: "" });
    expect(await run(["provision", "--no-github", "--account-id", "acct1"], viaFlag.io(instance()))).toBe(0);
  });

  it("reports API errors without the token", async () => {
    const h = harness(new FakeCloudflare(), {
      fetch: async () => Response.json({ success: false, errors: [{ message: "Authentication error" }] }, { status: 403 }),
    });
    expect(await run(["provision", "--no-github"], h.io(instance()))).toBe(1);
    expect(h.errText()).toContain("403 Authentication error");
    expect(h.errText()).not.toContain("cf-secret-token");
  });

  describe("GitHub", () => {
    const gh = (status: number) => (command: string, args: string[], input?: string) => {
      calls.push({ command, args, input });
      return { status, stdout: "" };
    };
    const calls: { command: string; args: string[]; input: string | undefined }[] = [];

    it("--github sets the secret through stdin and the variable with gh", async () => {
      calls.length = 0;
      const h = harness(new FakeCloudflare(), { exec: gh(0) });
      expect(await run(["provision", "--github"], h.io(instance()))).toBe(0);
      const secret = calls.find((c) => c.args[0] === "secret");
      expect(secret?.args).toEqual(["secret", "set", "CLOUDFLARE_API_TOKEN", "--repo", "acme/flags"]);
      expect(secret?.input).toBe("cf-secret-token");
      expect(calls.some((c) => c.args.join(" ") === "variable set CF_ACCOUNT --repo acme/flags --body acct1")).toBe(true);
      expect(calls.flatMap((c) => c.args).join(" ")).not.toContain("cf-secret-token");
    });

    it("--github fails when gh is unavailable", async () => {
      const h = harness(new FakeCloudflare(), { exec: () => ({ status: 1, stdout: "" }) });
      expect(await run(["provision", "--github"], h.io(instance()))).toBe(1);
      expect(h.errText()).toContain("GitHub CLI");
    });

    it("prints the commands without --github, even when gh is ready, if there is no terminal", async () => {
      calls.length = 0;
      const h = harness(new FakeCloudflare(), { exec: gh(0) });
      expect(await run(["provision"], h.io(instance()))).toBe(0);
      expect(calls.filter((c) => c.args[0] === "secret")).toEqual([]);
      expect(h.text()).toContain("gh variable set CF_ACCOUNT --repo acme/flags --body acct1");
    });

    it("asks first when gh is ready and a terminal exists", async () => {
      calls.length = 0;
      const asked: string[] = [];
      const h = harness(new FakeCloudflare(), {
        exec: gh(0),
        prompt: async (q) => (asked.push(q), "y"),
      });
      expect(await run(["provision"], h.io(instance()))).toBe(0);
      expect(asked).toHaveLength(1);
      expect(calls.some((c) => c.args[0] === "secret")).toBe(true);
    });
  });
});
