/// <reference types="node" />
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseConfigText } from "../src/compiler/config.js";
import { run, type CliIo } from "../src/compiler/run.js";

const VALID = `version: 1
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

function problems(text: string): string[] {
  return parseConfigText(text).problems;
}

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: (cwd: string): CliIo => ({
      stdout: (t) => void out.push(t),
      stderr: (t) => void err.push(t),
      env: {},
      cwd,
    }),
  };
}

function instance(config?: string): string {
  const dir = mkdtempSync(join(tmpdir(), "switch-config-"));
  cpSync(new URL("./fixtures/flags/", import.meta.url), join(dir, "flags"), { recursive: true });
  if (config !== undefined) writeFileSync(join(dir, "switch.config.yaml"), config);
  return dir;
}

describe("parseConfigText", () => {
  it("accepts a valid config", () => {
    const result = parseConfigText(VALID);
    expect(result.problems).toEqual([]);
    expect(result.data?.environments["prod"]).toEqual({ change: "pull_request", emergency_off: true });
  });

  it("accepts panel_address", () => {
    expect(problems(VALID + "panel_address: https://panel.switch.plu.nz\n")).toEqual([]);
  });

  it.each([
    ["version 2", VALID.replace("version: 1", "version: 2"), "/version"],
    ["bad repository", VALID.replace("plu-nz/ops.switch", "ops.switch"), "/repository"],
    ["http address", VALID.replace("https://switch.plu.nz", "http://switch.plu.nz"), "/address"],
    ["address with path", VALID.replace("https://switch.plu.nz", "https://switch.plu.nz/x"), "/address"],
    ["unknown runtime", VALID.replace("runtime: cloudflare", "runtime: node"), "/runtime"],
    ["bad worker name", VALID.replace("worker_name: switch", "worker_name: Switch_1"), "/cloudflare/worker_name"],
    ["bad variable", VALID.replace("CLOUDFLARE_ACCOUNT_ID", "1-ID"), "/cloudflare/account_id_var"],
    ["bad change", VALID.replace("change: direct", "change: push"), "/environments/dev/change"],
    ["string emergency_off", VALID.replace("emergency_off: true", "emergency_off: yes please"), "/environments/prod/emergency_off"],
    ["reserved environment", VALID.replace("  dev:", "  description:"), "/environments"],
    ["extra field", VALID + "extra: 1\n", "extra"],
  ])("rejects %s", (_name, text, where) => {
    const found = problems(text);
    expect(found.length).toBeGreaterThan(0);
    expect(found.join("\n")).toContain(where);
  });

  it("rejects missing required fields", () => {
    expect(problems("version: 1\n").join("\n")).toContain("must have required property");
  });

  it("rejects duplicate keys, anchors and invalid YAML", () => {
    expect(problems(VALID + "version: 1\n").join("\n")).toContain("YAML");
    expect(problems(VALID.replace("dev:", "dev: &a")).join("\n")).toContain("anchors");
    expect(problems("a: [").join("\n")).toContain("YAML");
  });
});

describe("switch check with a config", () => {
  it("checks switch.config.yaml next to the flags directory when it exists", async () => {
    const dir = instance(VALID);
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(0);
    expect(c.out.join("")).toContain("switch.config.yaml ok");
  });

  it("fails when that config is invalid", async () => {
    const dir = instance(VALID.replace("version: 1", "version: 2"));
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(1);
    expect(c.err.join("")).toContain("switch.config.yaml: /version");
  });

  it("skips the config when the default file is absent", async () => {
    const c = capture();
    expect(await run(["check", "flags"], c.io(instance()))).toBe(0);
    expect(c.out.join("")).not.toContain("switch.config.yaml");
  });

  it("checks the file given with --config, and fails when it is missing", async () => {
    const dir = instance();
    writeFileSync(join(dir, "other.yaml"), VALID);
    const ok = capture();
    expect(await run(["check", "flags", "--config", "other.yaml"], ok.io(dir))).toBe(0);
    expect(ok.out.join("")).toContain("switch.config.yaml ok");
    const missing = capture();
    expect(await run(["check", "flags", "--config", "nope.yaml"], missing.io(dir))).toBe(1);
    expect(missing.err.join("")).toContain("nope.yaml");
  });

  it("reports flags and config problems together, and compile ignores the config", async () => {
    const dir = instance("version: 9\n");
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(1);
    const out = capture();
    expect(await run(["compile", "flags", "--out", "s.json", "--revision", "local"], out.io(dir))).toBe(0);
  });
});
