/// <reference types="node" />
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run, type CliIo } from "../src/compiler/run.js";
import { githubAppUrl } from "../src/compiler/github-app.js";

function harness(cwd: string) {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = { stdout: (t) => void out.push(t), stderr: (t) => void err.push(t), env: {}, cwd };
  return { io, out: () => out.join(""), err: () => err.join("") };
}
const CONFIG = `version: 1
repository: acme/flags
address: https://flags.acme.dev
runtime: cloudflare
cloudflare:
  worker_name: acme-switch
  account_id_var: CF_ACCOUNT
environments:
  dev:
    change: direct
    emergency_off: false
`;

describe("githubAppUrl", () => {
  it("builds an organization registration URL with the documented parameters", () => {
    const { url, name } = githubAppUrl({ org: "acme", address: "https://flags.acme.dev" });
    expect(name).toBe("Switch flags.acme.dev");
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://github.com/organizations/acme/settings/apps/new");
    const q = u.searchParams;
    expect(q.get("name")).toBe("Switch flags.acme.dev");
    expect(q.get("url")).toBe("https://flags.acme.dev");
    expect(q.getAll("callback_urls[]")).toEqual(["https://flags.acme.dev/panel/auth/callback"]);
    expect(q.get("request_oauth_on_install")).toBe("false");
    expect(q.get("public")).toBe("false");
    expect(q.get("webhook_active")).toBe("false");
    expect(Object.fromEntries(["contents", "pull_requests", "actions", "metadata"].map((k) => [k, q.get(k)]))).toEqual({
      contents: "write",
      pull_requests: "write",
      actions: "read",
      metadata: "read",
    });
    expect(q.has("events[]")).toBe(false);
  });
  it("uses the personal account URL without an organization", () => {
    const { url } = githubAppUrl({ org: undefined, address: "https://flags.acme.dev", name: "My Switch" });
    expect(url.startsWith("https://github.com/settings/apps/new?")).toBe(true);
    expect(new URL(url).searchParams.get("name")).toBe("My Switch");
  });
  it("rejects bad addresses, organizations, and names", () => {
    expect(() => githubAppUrl({ org: "acme", address: "http://flags.acme.dev" })).toThrow(/https origin/);
    expect(() => githubAppUrl({ org: "acme", address: "https://flags.acme.dev/path" })).toThrow(/https origin/);
    expect(() => githubAppUrl({ org: "a/b", address: "https://flags.acme.dev" })).toThrow(/organization/);
    expect(() => githubAppUrl({ org: "acme", address: "https://flags.acme.dev", name: "x".repeat(35) })).toThrow(/--name/);
    expect(() => githubAppUrl({ org: "acme", address: "https://switch-flags.example-account.workers.dev" })).toThrow(/default .* pass --name/);
  });
});

describe("switch github-app", () => {
  it("defaults the address from switch.config.yaml and prints the next steps", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-app-"));
    writeFileSync(join(dir, "switch.config.yaml"), CONFIG);
    const h = harness(dir);
    expect(await run(["github-app", "--org", "acme"], h.io), h.err()).toBe(0);
    const [first] = h.out().split("\n") as [string];
    expect(new URL(first).searchParams.get("url")).toBe("https://flags.acme.dev");
    expect(h.out()).toContain("Expire user authorization tokens");
    expect(h.out()).toContain("acme/flags");
    expect(h.out()).toContain("switch provision --panel");
  });
  it("--backend registers the read-only App: contents and metadata read, no callback, no sign-in", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-app-"));
    writeFileSync(join(dir, "switch.config.yaml"), CONFIG);
    const h = harness(dir);
    expect(await run(["github-app", "--org", "acme", "--backend"], h.io), h.err()).toBe(0);
    const params = new URL(h.out().split("\n")[0] as string).searchParams;
    expect(params.get("contents")).toBe("read");
    expect(params.get("metadata")).toBe("read");
    expect([...params.keys()].filter((k) => ["actions", "pull_requests", "issues"].includes(k))).toEqual([]);
    expect(params.has("callback_urls[]")).toBe(false);
    expect(params.get("webhook_active")).toBe("false");
    expect(params.get("name")).toBe("Switch backend flags.acme.dev");
    expect(h.out()).toContain("Generate a private key");
    expect(h.out()).toContain("fromGitHub");
    expect(h.out()).not.toContain("switch provision --panel");
  });
  it("needs --org or --user, not both, and an address", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-app-"));
    for (const args of [["github-app"], ["github-app", "--org", "a", "--user"], ["github-app", "--user"]]) {
      const h = harness(dir);
      expect(await run(args, h.io)).toBe(2);
    }
    const h = harness(dir);
    expect(await run(["github-app", "--user", "--address", "https://x.example.com"], h.io), h.err()).toBe(0);
    expect(h.out().startsWith("https://github.com/settings/apps/new?")).toBe(true);
  });
});
