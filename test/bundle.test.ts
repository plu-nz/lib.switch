/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PanelState } from "../src/contract.js";
import { toBase64Url } from "../src/server/panel/crypto.js";
import { GithubMock } from "./github-mock.js";

const dist = new URL("../dist/", import.meta.url);
function jsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? jsFiles(path) : path.endsWith(".js") ? [path] : [];
  });
}

describe("Worker bundles", () => {
  const dirs = ["runtimes/cloudflare", "runtimes/node", "server"].map((d) => new URL(d, dist).pathname);
  it("contain no eval and no Function constructor (Workers forbid runtime code generation)", () => {
    const files = dirs.flatMap(jsFiles);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/\bnew Function\b/);
      expect(text, file).not.toMatch(/\beval\s*\(/);
      expect(text, file).not.toMatch(/\bFunction\s*\(/);
    }
  });
  it("keep the Cloudflare and neutral bundles free of node: imports and Node globals", () => {
    for (const file of ["runtimes/cloudflare", "server", "client"].map((d) => new URL(d, dist).pathname).flatMap(jsFiles)) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/(?:from|import)\s*\(?\s*["'](?:node:|fs|http|https|net|stream|path|os|crypto)["'\/]/);
      expect(text, file).not.toMatch(/\bprocess\./);
    }
  });
  it("bundle yaml and the standalone validator instead of importing them", () => {
    for (const file of dirs.flatMap(jsFiles)) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/from\s+["'](?:yaml|ajv)/);
    }
  });
  it("read and validate flags files from the built Worker", async () => {
    const { createSwitchWorker } = (await import(new URL("runtimes/cloudflare/index.js", dist).href)) as typeof import("../src/runtimes/cloudflare/index.js");
    const gh = new GithubMock();
    gh.branches["main"] = {
      "flags/stock.yaml": "project: stock\nenvironments: [dev]\nflags:\n  a:\n    description: A\n    dev: { enabled: true, rollout: 30 }\n",
      "flags/bad.yaml": "project: bad\nenvironments: [dev]\nflags:\n  Bad:\n    description: x\n    dev: { enabled: true }\n",
    };
    const instance = { schemaVersion: 1, repository: "plu-nz/ops.switch", address: "https://switch.plu.nz", environments: { dev: { change: "direct", emergency_off: false } } };
    const worker = createSwitchWorker({ schemaVersion: 1, revision: "local", projects: {} }, { instance, fetch: gh.fetch });
    const env = {
      SWITCH_SESSION_KEY: toBase64Url(new Uint8Array(32).fill(3)),
      SWITCH_GITHUB_CLIENT_ID: "id",
      SWITCH_GITHUB_CLIENT_SECRET: "secret",
    };
    const login = await worker.fetch(new Request("https://switch.plu.nz/panel/auth/login"), env);
    const location = new URL(login.headers.get("Location") as string);
    gh.challenge = location.searchParams.get("code_challenge") as string;
    const oauth = (login.headers.get("Set-Cookie") as string).split(";")[0] as string;
    const callback = await worker.fetch(
      new Request(`https://switch.plu.nz/panel/auth/callback?code=${gh.validCode}&state=${location.searchParams.get("state")}`, { headers: { Cookie: oauth } }),
      env,
    );
    const session = callback.headers.getSetCookie().find((c) => c.startsWith("switch_session="))?.split(";")[0] as string;
    const res = await worker.fetch(new Request("https://switch.plu.nz/panel/api/state", { headers: { Cookie: session } }), env);
    expect(res.status).toBe(200);
    const state = (await res.json()) as PanelState;
    expect(state.projects["stock"]?.flags["a"]?.states["dev"]).toEqual({ enabled: true, rollout: 30 });
    expect(state.invalid[0]?.file).toBe("flags/bad.yaml");
  });
});
