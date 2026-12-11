/// <reference types="node" />
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run, type CliIo } from "../src/compiler/run.js";
import { INSTANCE_PATH, type InstanceData } from "../src/contract.js";

const CONFIG = `version: 1
repository: plu-nz/ops.switch
address: https://switch.plu.nz
runtime: cloudflare
cloudflare:
  worker_name: switch
  account_id_var: CLOUDFLARE_ACCOUNT_ID
environments:
  dev:
    change: direct
    emergency_off: false
  prod:
    change: pull_request
    emergency_off: true
`;
const REV = "0123456789abcdef0123456789abcdef01234567";
function dirWith(config?: string): string {
  const dir = mkdtempSync(join(tmpdir(), "switch-instance-"));
  cpSync(new URL("./fixtures/flags/", import.meta.url), join(dir, "flags"), { recursive: true });
  // The fixture has a "shop" project with only prod; the config lists dev and prod, both used.
  if (config !== undefined) writeFileSync(join(dir, "switch.config.yaml"), config);
  return dir;
}
function cli(cwd: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return { out, err, io: { stdout: (t) => void out.push(t), stderr: (t) => void err.push(t), env: {}, cwd } };
}

describe("compile writes instance.json", () => {
  it("writes it next to --out from the config beside the flags directory", async () => {
    const dir = dirWith(CONFIG);
    const c = cli(dir);
    expect(await run(["compile", "flags", "--out", ".switch/snapshot.json", "--revision", REV], c.io)).toBe(0);
    const text = readFileSync(join(dir, INSTANCE_PATH), "utf8");
    expect(text.endsWith("\n")).toBe(true);
    const instance = JSON.parse(text) as InstanceData;
    expect(instance).toEqual({
      schemaVersion: 1,
      repository: "plu-nz/ops.switch",
      address: "https://switch.plu.nz",
      environments: {
        dev: { change: "direct", emergency_off: false },
        prod: { change: "pull_request", emergency_off: true },
      },
    });
    expect(Object.keys(instance)).not.toContain("cloudflare");
    expect(c.out.join("")).toContain("instance.json");
  });
  it("writes it in the directory of --out, wherever that is", async () => {
    const dir = dirWith(CONFIG);
    expect(await run(["compile", "flags", "--out", "out/a.json", "--revision", REV], cli(dir).io)).toBe(0);
    expect(existsSync(join(dir, "out", "instance.json"))).toBe(true);
  });
  it("writes nothing extra without a config", async () => {
    const dir = dirWith();
    expect(await run(["compile", "flags", "--out", "out/a.json", "--revision", REV], cli(dir).io)).toBe(0);
    expect(existsSync(join(dir, "out", "instance.json"))).toBe(false);
  });
  it("takes --config, and a missing explicit config is an error", async () => {
    const dir = dirWith();
    writeFileSync(join(dir, "other.yaml"), CONFIG);
    expect(await run(["compile", "flags", "--out", "o/a.json", "--config", "other.yaml", "--revision", REV], cli(dir).io)).toBe(0);
    expect(existsSync(join(dir, "o", "instance.json"))).toBe(true);
    const c = cli(dir);
    expect(await run(["compile", "flags", "--out", "p/a.json", "--config", "nope.yaml"], c.io)).toBe(1);
    expect(existsSync(join(dir, "p"))).toBe(false);
  });
  it("fails and writes nothing when the config is invalid or disagrees with the flags", async () => {
    for (const bad of [CONFIG.replace("version: 1", "version: 2"), CONFIG.replace("  prod:\n    change: pull_request\n    emergency_off: true\n", "")]) {
      const dir = dirWith(bad);
      const c = cli(dir);
      expect(await run(["compile", "flags", "--out", "o/a.json", "--revision", REV], c.io)).toBe(1);
      expect(c.err.join("")).toContain("switch.config.yaml");
      expect(existsSync(join(dir, "o"))).toBe(false);
    }
  });
});
