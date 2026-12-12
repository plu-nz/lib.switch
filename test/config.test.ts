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
    ["uppercase address", VALID.replace("https://switch.plu.nz", "https://Switch.plu.nz"), "/address"],
    ["address with path", VALID.replace("https://switch.plu.nz", "https://switch.plu.nz/x"), "/address"],
    ["unknown runtime", VALID.replace("runtime: cloudflare", "runtime: deno"), "/runtime"],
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

  it("reports config problems in check, and compile fails on an invalid config instead of writing a stale instance.json", async () => {
    const dir = instance("version: 9\n");
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(1);
    const out = capture();
    expect(await run(["compile", "flags", "--out", "s.json", "--revision", "local"], out.io(dir))).toBe(1);
    expect(out.err.join("")).toContain("switch.config.yaml");
  });
});

describe("config cross-check and config get", () => {
  const flagsIn = (dir: string, envs: string[]) =>
    writeFileSync(
      join(dir, "flags", "shop.yaml"),
      `project: shop\nenvironments: [${envs.join(", ")}]\nflags:\n  f:\n    description: d\n${envs.map((e) => `    ${e}: { enabled: false }\n`).join("")}`,
    );

  it("fails when flags use an environment the config does not list", async () => {
    const dir = instance(VALID.replace("  dev:\n    change: direct\n    emergency_off: false\n", ""));
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(1);
    expect(c.err.join("")).toContain('switch.config.yaml: /environments: "dev" is used in flags but not listed');
  });

  it("fails when a listed environment is used by no flags file", async () => {
    const dir = instance(VALID + "  staging:\n    change: direct\n    emergency_off: false\n");
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(1);
    expect(c.err.join("")).toContain("switch.config.yaml: /environments/staging: not used by any flags file");
  });

  it("passes when the environments match across files", async () => {
    const dir = instance(VALID);
    flagsIn(dir, ["prod", "dev"]);
    expect(await run(["check", "flags"], capture().io(dir))).toBe(0);
  });

  it.each([
    ["repository", "plu-nz/ops.switch"],
    ["address", "https://switch.plu.nz"],
    ["runtime", "cloudflare"],
    ["worker_name", "switch"],
    ["account_id_var", "CLOUDFLARE_ACCOUNT_ID"],
    ["environments", "dev\nprod"],
  ])("config get %s", async (key, expected) => {
    const dir = instance(VALID);
    const c = capture();
    expect(await run(["config", "get", key], c.io(dir))).toBe(0);
    expect(c.out.join("")).toBe(`${expected}\n`);
  });

  it("config get fails for an unset or unknown key, an invalid file, or a missing file", async () => {
    const dir = instance(VALID);
    const unset = capture();
    expect(await run(["config", "get", "panel_address"], unset.io(dir))).toBe(1);
    expect(await run(["config", "get", "nope"], capture().io(dir))).toBe(2);
    expect(await run(["config", "set", "address"], capture().io(dir))).toBe(2);
    const bad = instance("version: 3\n");
    expect(await run(["config", "get", "address"], capture().io(bad))).toBe(1);
    expect(await run(["config", "get", "address"], capture().io(instance()))).toBe(1);
  });
});
