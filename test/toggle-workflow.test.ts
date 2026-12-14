/// <reference types="node" />
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { packageVersion } from "../src/compiler/init.js";
import { run, type CliIo } from "../src/compiler/run.js";
import { renderInstance } from "../src/compiler/templates.js";
import {
  NO_FLAGS_OPTION,
  TOGGLE_MARKER,
  flagTargets,
  isGeneratedToggle,
  renderToggleWorkflow,
  toggleRefOf,
  toggleStatus,
} from "../src/flags/toggle-workflow.js";

const input = { ref: "v0.6.0", flags: ["web/zeta", "api/beta", "web/alpha", "api/beta"], environments: ["dev", "prod"] };
type Inputs = Record<string, { type: string; options?: string[]; required?: boolean; default?: string }>;
const inputsOf = (text: string): Inputs => (parse(text) as { on: { workflow_dispatch: { inputs: Inputs } } }).on.workflow_dispatch.inputs;

describe("renderToggleWorkflow", () => {
  const text = renderToggleWorkflow(input);
  it("is deterministic and marked as generated", () => {
    expect(renderToggleWorkflow({ ...input, flags: [...input.flags].reverse() })).toBe(text);
    expect(text.startsWith(`${TOGGLE_MARKER}\n`)).toBe(true);
    expect(isGeneratedToggle(text)).toBe(true);
    expect(isGeneratedToggle(`name: Toggle flag\n${TOGGLE_MARKER}\n`)).toBe(false);
  });
  it("offers every flag, sorted and once, and the environments in config order", () => {
    const inputs = inputsOf(text);
    expect(inputs["flag"]).toMatchObject({ type: "choice", required: true, options: ["api/beta", "web/alpha", "web/zeta"] });
    expect(inputs["environment"]).toMatchObject({ type: "choice", required: true, options: ["dev", "prod"] });
    expect(inputs["enabled"]).toMatchObject({ type: "choice", default: "unchanged", options: ["unchanged", "true", "false"] });
  });
  it("makes rollout an optional number input", () => {
    expect(inputsOf(text)["rollout"]).toMatchObject({ type: "number", required: false });
    expect(inputsOf(text)["rollout"]).not.toHaveProperty("default");
  });
  it("stays within GitHub's 25 inputs", () => {
    expect(Object.keys(inputsOf(text))).toEqual(["flag", "environment", "enabled", "rollout"]);
  });
  it("lists one placeholder option when there are no flags", () => {
    const empty = renderToggleWorkflow({ ...input, flags: [] });
    expect(inputsOf(empty)["flag"]?.options).toEqual([NO_FLAGS_OPTION]);
  });
  it("calls the reusable workflows at the pinned tag and passes the dropdown as target", () => {
    expect(text).toContain("plu-nz/lib.switch/.github/workflows/instance-toggle.yml@v0.6.0\n");
    expect(text).toContain("target: ${{ inputs.flag }}");
    expect(text).toContain("rollout: ${{ format('{0}', inputs.rollout) }}");
    expect(text).not.toMatch(/project: \$\{\{/);
    expect(toggleRefOf(text)).toBe("v0.6.0");
  });
  it("refuses a release tag that is not a version", () => {
    expect(() => renderToggleWorkflow({ ...input, ref: "main" })).toThrow(/release tag/);
  });
  it("is what switch init writes", () => {
    const files = renderInstance(
      { repository: "acme/flags", address: "https://flags.acme.dev", workerName: "w", accountIdVar: "ID", project: "web", environments: ["dev", "prod"], owner: "@a" },
      packageVersion(),
    );
    expect(files[".github/workflows/toggle.yml"]).toBe(
      renderToggleWorkflow({ ref: `v${packageVersion()}`, flags: ["web/example_flag"], environments: ["dev", "prod"] }),
    );
  });
});

describe("flagTargets and toggleStatus", () => {
  it("names flags as project/flag", () => {
    expect(flagTargets([{ project: "web", flags: { a: {}, b: {} } }])).toEqual(["web/a", "web/b"]);
  });
  const base = { flags: ["web/a"], environments: ["dev"] };
  it("reports missing, current, stale and custom files, and keeps the file's own pin", () => {
    const current = renderToggleWorkflow({ ...base, ref: "v0.5.9" });
    expect(toggleStatus(undefined, base, "v0.6.0")).toMatchObject({ status: "missing" });
    expect(toggleStatus(current, base, "v0.6.0")).toEqual({ status: "current", text: current });
    const stale = toggleStatus(current, { ...base, flags: ["web/a", "web/b"] }, "v0.6.0");
    expect(stale.status).toBe("stale");
    expect(toggleRefOf(stale.text)).toBe("v0.5.9");
    const custom = "name: Toggle flag\n";
    expect(toggleStatus(custom, base, "v0.6.0")).toEqual({ status: "custom", text: custom });
  });
});

const tmp = () => mkdtempSync(join(tmpdir(), "switch-toggle-"));
function instance(flagNames: string[]): string {
  const root = tmp();
  mkdirSync(join(root, "flags"));
  mkdirSync(join(root, ".github", "workflows"), { recursive: true });
  writeFileSync(
    join(root, "switch.config.yaml"),
    "version: 1\nrepository: acme/flags\naddress: https://flags.acme.dev\nruntime: none\nenvironments:\n  dev:\n    change: direct\n    emergency_off: false\n  prod:\n    change: pull_request\n    emergency_off: true\n",
  );
  writeFileSync(
    join(root, "flags", "web.yaml"),
    `project: web\nenvironments: [dev, prod]\nflags:\n${flagNames.map((f) => `  ${f}:\n    description: x\n    dev: { enabled: false }\n    prod: { enabled: false }\n`).join("")}`,
  );
  return root;
}
async function cli(root: string, args: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = { stdout: (t) => void out.push(t), stderr: (t) => void err.push(t), env: {}, cwd: root };
  const code = await run(args, io);
  return { code, out: out.join(""), err: err.join("") };
}

describe("switch workflows toggle", () => {
  it("prints, checks and writes the generated file", async () => {
    const root = instance(["alpha", "beta"]);
    const path = join(root, ".github/workflows/toggle.yml");
    const printed = await cli(root, ["workflows", "toggle"]);
    expect(printed.code).toBe(0);
    expect(inputsOf(printed.out)["flag"]?.options).toEqual(["web/alpha", "web/beta"]);
    expect((await cli(root, ["workflows", "toggle", "--check"])).code).toBe(1);
    expect((await cli(root, ["workflows", "toggle", "--write"])).code).toBe(0);
    expect(readFileSync(path, "utf8")).toBe(printed.out);
    expect((await cli(root, ["workflows", "toggle", "--check"])).code).toBe(0);
    writeFileSync(
      join(root, "flags", "web.yaml"),
      readFileSync(join(root, "flags", "web.yaml"), "utf8") + "  gamma:\n    description: x\n    dev: { enabled: false }\n    prod: { enabled: false }\n",
    );
    const stale = await cli(root, ["workflows", "toggle", "--check"]);
    expect(stale.code).toBe(1);
    expect(stale.err).toContain("out of date");
    expect((await cli(root, ["workflows", "toggle", "--write"])).code).toBe(0);
    expect(inputsOf(readFileSync(path, "utf8"))["flag"]?.options).toEqual(["web/alpha", "web/beta", "web/gamma"]);
  });
  it("never overwrites a file without the marker", async () => {
    const root = instance(["alpha"]);
    const path = join(root, ".github/workflows/toggle.yml");
    writeFileSync(path, "name: My toggle\n");
    const written = await cli(root, ["workflows", "toggle", "--write"]);
    expect(written.code).toBe(0);
    expect(written.err).toContain("customized");
    expect(readFileSync(path, "utf8")).toBe("name: My toggle\n");
    expect((await cli(root, ["workflows", "toggle", "--check"])).code).toBe(0);
  });
  it("rejects both --write and --check, and anything but toggle", async () => {
    const root = instance(["alpha"]);
    expect((await cli(root, ["workflows", "toggle", "--write", "--check"])).code).toBe(2);
    expect((await cli(root, ["workflows", "other"])).code).toBe(2);
  });
  it("switch check warns about a stale generated file without failing, and ignores a customized one", async () => {
    const root = instance(["alpha"]);
    const path = join(root, ".github/workflows/toggle.yml");
    writeFileSync(path, renderToggleWorkflow({ ref: "v0.6.0", flags: [], environments: ["dev", "prod"] }));
    const stale = await cli(root, ["check", "flags"]);
    expect(stale.code).toBe(0);
    expect(stale.err).toContain("toggle.yml is out of date");
    writeFileSync(path, "name: My toggle\n");
    const custom = await cli(root, ["check", "flags"]);
    expect(custom.code).toBe(0);
    expect(custom.err).not.toContain("toggle.yml");
  });
});
