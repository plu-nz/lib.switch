/// <reference types="node" />
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseConfigText } from "../src/compiler/config.js";
import { run, type CliIo } from "../src/compiler/run.js";
import { renderInstance } from "../src/compiler/templates.js";
import { parseRules } from "../src/rules.js";

const REV = "0123456789abcdef0123456789abcdef01234567";
const CONFIG = `version: 1
repository: acme/flags
address: https://flags.acme.dev
runtime: cloudflare
snapshot_branch: switch-snapshot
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
const NODE_CONFIG = `version: 1
repository: acme/flags
address: https://flags.acme.dev
runtime: node
environments:
  dev:
    change: direct
    emergency_off: false
  prod:
    change: pull_request
    emergency_off: true
`;

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return { out, err, io: (cwd: string): CliIo => ({ stdout: (t) => void out.push(t), stderr: (t) => void err.push(t), env: {}, cwd }) };
}
function instance(config: string): string {
  const dir = mkdtempSync(join(tmpdir(), "switch-core-"));
  cpSync(new URL("./fixtures/flags/", import.meta.url), join(dir, "flags"), { recursive: true });
  writeFileSync(join(dir, "switch.config.yaml"), config);
  return dir;
}
function files(dir: string, base = dir): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? files(join(dir, e.name), base) : [join(dir, e.name).slice(base.length + 1)]))
    .sort();
}

describe("config: runtime and snapshot_branch", () => {
  it("accepts node and none without a cloudflare block, and requires the block for cloudflare", () => {
    expect(parseConfigText(NODE_CONFIG).problems).toEqual([]);
    expect(parseConfigText(NODE_CONFIG.replace("node", "none")).problems).toEqual([]);
    expect(parseConfigText(CONFIG).problems).toEqual([]);
    expect(parseConfigText(CONFIG.replace(/cloudflare:\n {2}worker_name.*\n {2}account_id_var.*\n/, "")).problems.join()).toContain("cloudflare");
  });
  it("rejects a cloudflare block for node and none", () => {
    const withBlock = NODE_CONFIG.replace("environments:", "cloudflare:\n  worker_name: x\n  account_id_var: Y\nenvironments:");
    expect(parseConfigText(withBlock).problems).not.toEqual([]);
    expect(parseConfigText(withBlock.replace("node", "none")).problems).not.toEqual([]);
  });
  it("validates snapshot_branch", () => {
    for (const ok of ["switch-snapshot", "flags.v1", "a_b"]) {
      expect(parseConfigText(CONFIG.replace("switch-snapshot", ok)).problems, ok).toEqual([]);
    }
    for (const bad of ["main", "has space", "a/b", "-x", "a..b;rm", "x".repeat(101)]) {
      const text = CONFIG.replace("switch-snapshot", bad.includes(" ") ? `"${bad}"` : bad);
      expect(parseConfigText(text).problems, bad).not.toEqual([]);
    }
  });
  it("config get snapshot_branch and runtime", async () => {
    const dir = instance(CONFIG);
    const c = capture();
    expect(await run(["config", "get", "snapshot_branch"], c.io(dir))).toBe(0);
    expect(c.out.join("")).toBe("switch-snapshot\n");
    const none = capture();
    expect(await run(["config", "get", "snapshot_branch"], none.io(instance(NODE_CONFIG)))).toBe(1);
    const rt = capture();
    expect(await run(["config", "get", "runtime"], rt.io(instance(NODE_CONFIG)))).toBe(0);
    expect(rt.out.join("")).toBe("node\n");
    const worker = capture();
    expect(await run(["config", "get", "worker_name"], worker.io(instance(NODE_CONFIG)))).toBe(1);
  });
  it("switch check accepts a node instance", async () => {
    expect(await run(["check", "flags"], capture().io(instance(NODE_CONFIG)))).toBe(0);
  });
});

describe("switch compile --branch-dir", () => {
  it("writes the snapshot, the instance data, and one rules document per project and environment", async () => {
    const dir = instance(CONFIG);
    const c = capture();
    expect(await run(["compile", "flags", "--out", ".switch/snapshot.json", "--revision", REV, "--branch-dir", "out"], c.io(dir))).toBe(0);
    expect(files(join(dir, "out"))).toEqual(["instance.json", "shop/prod.json", "snapshot.json", "stock/dev.json", "stock/prod.json"]);
    expect(readFileSync(join(dir, "out/snapshot.json"), "utf8")).toBe(readFileSync(join(dir, ".switch/snapshot.json"), "utf8"));
    expect(readFileSync(join(dir, "out/instance.json"), "utf8")).toBe(readFileSync(join(dir, ".switch/instance.json"), "utf8"));
    const rules = parseRules(JSON.parse(readFileSync(join(dir, "out/stock/dev.json"), "utf8")));
    expect(rules).toMatchObject({ revision: REV, project: "stock", environment: "dev" });
    expect(Object.keys(rules.flags)).toEqual(["new_scanner", "opening_csv"]);
    expect(readFileSync(join(dir, "out/stock/dev.json"), "utf8").endsWith("}\n")).toBe(true);
    // Deterministic: a second run writes the same bytes.
    const first = readFileSync(join(dir, "out/stock/prod.json"), "utf8");
    await run(["compile", "flags", "--out", ".switch/snapshot.json", "--revision", REV, "--branch-dir", "out"], capture().io(dir));
    expect(readFileSync(join(dir, "out/stock/prod.json"), "utf8")).toBe(first);
  });
  it("omits instance.json when there is no config, and the rules still validate", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-core-"));
    cpSync(new URL("./fixtures/flags/", import.meta.url), join(dir, "flags"), { recursive: true });
    expect(await run(["compile", "flags", "--out", "s.json", "--revision", REV, "--branch-dir", "b"], capture().io(dir))).toBe(0);
    expect(existsSync(join(dir, "b/instance.json"))).toBe(false);
    expect(existsSync(join(dir, "b/shop/prod.json"))).toBe(true);
  });
});

describe("switch init --runtime", () => {
  const base = ["init", "site", "--repository", "acme/flags", "--address", "https://flags.acme.dev", "--owner", "@acme"];
  it("writes snapshot_branch and the publish caller for cloudflare", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-core-"));
    expect(await run(base, capture().io(dir))).toBe(0);
    const config = readFileSync(join(dir, "site/switch.config.yaml"), "utf8");
    expect(config).toContain("runtime: cloudflare\nsnapshot_branch: switch-snapshot\ncloudflare:");
    expect(parseConfigText(config).problems).toEqual([]);
    expect(readFileSync(join(dir, "site/.github/workflows/deploy.yml"), "utf8")).toContain("instance-publish.yml@");
    expect(existsSync(join(dir, "site/wrangler.jsonc"))).toBe(true);
    expect(await run(["check", "site/flags"], capture().io(dir))).toBe(0);
  });
  it.each(["node", "none"])("--runtime %s leaves out the Worker files and the cloudflare block", async (runtime) => {
    const dir = mkdtempSync(join(tmpdir(), "switch-core-"));
    expect(await run([...base, "--runtime", runtime], capture().io(dir))).toBe(0);
    const config = readFileSync(join(dir, "site/switch.config.yaml"), "utf8");
    expect(config).toContain(`runtime: ${runtime}\nsnapshot_branch: switch-snapshot\nenvironments:`);
    expect(config).not.toContain("cloudflare:");
    expect(parseConfigText(config).problems).toEqual([]);
    for (const f of ["wrangler.jsonc", "src/index.ts", "tsconfig.json", "pnpm-workspace.yaml"]) {
      expect(existsSync(join(dir, "site", f)), f).toBe(false);
    }
    const pkg = JSON.parse(readFileSync(join(dir, "site/package.json"), "utf8")) as { devDependencies: Record<string, string> };
    expect(Object.keys(pkg.devDependencies)).toEqual(["@plunz/switch"]);
    expect(readFileSync(join(dir, "site/README.md"), "utf8")).toContain("## Backends");
    expect(await run(["check", "site/flags"], capture().io(dir))).toBe(0);
  });
  it("rejects an unknown runtime and writes nothing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-core-"));
    const c = capture();
    expect(await run([...base, "--runtime", "deno"], c.io(dir))).toBe(1);
    expect(c.err.join("")).toContain("runtime");
    expect(existsSync(join(dir, "site"))).toBe(false);
  });
  it("renders the same files for the same answers", () => {
    const answers = { repository: "acme/flags", address: "https://flags.acme.dev", workerName: "w", accountIdVar: "A", project: "p", environments: ["dev"], owner: "@acme" };
    expect(renderInstance({ ...answers, runtime: "none" }, "1.0.0")).toEqual(renderInstance({ ...answers, runtime: "none" }, "1.0.0"));
  });
});
