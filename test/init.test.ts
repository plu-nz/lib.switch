/// <reference types="node" />
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { packageVersion } from "../src/compiler/init.js";
import { run, type CliIo } from "../src/compiler/run.js";
import { renderInstance, tarballUrl } from "../src/compiler/templates.js";

const FLAGS = [
  "init",
  "site",
  "--repository",
  "acme/flags",
  "--address",
  "https://flags.acme.dev",
  "--worker-name",
  "acme-switch",
  "--project",
  "web",
  "--environments",
  "dev,prod",
  "--owner",
  "@acme/platform",
];

function capture(extra: Partial<CliIo> = {}) {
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
      ...extra,
    }),
  };
}

const tmp = () => mkdtempSync(join(tmpdir(), "switch-init-"));
const read = (dir: string, path: string) => readFileSync(join(dir, "site", path), "utf8");

describe("switch init", () => {
  it("scaffolds an instance non-interactively that passes switch check", async () => {
    const dir = tmp();
    const c = capture();
    expect(await run(FLAGS, c.io(dir))).toBe(0);
    for (const f of [
      "switch.config.yaml",
      "flags/web.yaml",
      "src/index.ts",
      "wrangler.jsonc",
      "package.json",
      "pnpm-workspace.yaml",
      "tsconfig.json",
      ".gitignore",
      ".github/CODEOWNERS",
      ".github/workflows/integration.yml",
      ".github/workflows/deploy.yml",
      ".github/workflows/toggle.yml",
      ".github/workflows/cleanup.yml",
      "README.md",
      "AGENTS.md",
    ]) {
      expect(existsSync(join(dir, "site", f)), f).toBe(true);
    }
    const check = capture();
    expect(await run(["check", "site/flags"], check.io(dir))).toBe(0);
    expect(check.out.join("")).toContain("switch.config.yaml ok");
    const get = capture();
    expect(await run(["config", "get", "address", "--config", "site/switch.config.yaml"], get.io(dir))).toBe(0);
    expect(get.out.join("")).toBe("https://flags.acme.dev\n");
  });

  it("pins the engine tarball and the reusable workflows to the CLI version", async () => {
    const dir = tmp();
    await run(FLAGS, capture().io(dir));
    const v = packageVersion();
    const pkg = JSON.parse(read(dir, "package.json")) as { devDependencies: Record<string, string> };
    expect(pkg.devDependencies["@plunz/switch"]).toBe(
      `https://github.com/plu-nz/lib.switch/releases/download/v${v}/plunz-switch-${v}.tgz`,
    );
    expect(tarballUrl(v)).toBe(pkg.devDependencies["@plunz/switch"]);
    for (const f of ["integration", "deploy", "toggle", "cleanup"]) {
      expect(read(dir, `.github/workflows/${f}.yml`)).toMatch(
        new RegExp(`uses: plu-nz/lib\\.switch/\\.github/workflows/instance-\\w+\\.yml@v${v.replaceAll(".", "\\.")}\\n`),
      );
    }
  });

  it("writes wrangler.jsonc with the custom domain and everything else off", async () => {
    const dir = tmp();
    await run(FLAGS, capture().io(dir));
    const w = JSON.parse(read(dir, "wrangler.jsonc")) as Record<string, unknown>;
    expect(w).toMatchObject({
      name: "acme-switch",
      routes: [{ pattern: "flags.acme.dev", custom_domain: true }],
      workers_dev: false,
      preview_urls: false,
      observability: { enabled: false },
    });
    expect(read(dir, ".github/CODEOWNERS")).toContain("* @acme/platform");
    expect(read(dir, "src/index.ts")).toContain('from "@plunz/switch/cloudflare"');
  });

  it("marks prod as pull_request with emergency_off and other environments as direct", async () => {
    const dir = tmp();
    await run(FLAGS, capture().io(dir));
    expect(read(dir, "switch.config.yaml")).toContain(
      "  dev:\n    change: direct\n    emergency_off: false\n  prod:\n    change: pull_request\n    emergency_off: true\n",
    );
  });

  it("refuses to overwrite and writes nothing", async () => {
    const dir = tmp();
    await run(FLAGS, capture().io(dir));
    writeFileSync(join(dir, "site", "README.md"), "mine");
    const second = tmp();
    const c = capture();
    // Same target again: every file exists.
    expect(await run(FLAGS, c.io(dir))).toBe(1);
    expect(c.err.join("")).toContain("README.md: already exists");
    expect(read(dir, "README.md")).toBe("mine");
    // A partial conflict leaves the rest unwritten.
    writeFileSync(join(second, "AGENTS.md"), "mine");
    expect(await run(["init", ".", ...FLAGS.slice(2)], capture().io(second))).toBe(1);
    expect(existsSync(join(second, "flags"))).toBe(false);
  });

  it("prompts for what is missing and takes the defaults on empty answers", async () => {
    const dir = tmp();
    const asked: string[] = [];
    const answers: Record<string, string> = {
      "Instance repository (owner/name)": "acme/flags",
      "Public address (https://host)": "https://flags.acme.dev/",
      "CODEOWNERS owner (@user or @org/team)": "@acme/platform",
    };
    const c = capture({
      prompt: async (q) => (asked.push(q), answers[q] ?? ""),
    });
    expect(await run(["init", "site"], c.io(dir))).toBe(0);
    expect(asked).toHaveLength(6);
    expect(read(dir, "wrangler.jsonc")).toContain('"name": "switch"');
    expect(read(dir, "flags/example.yaml")).toContain("project: example");
    expect(read(dir, ".github/CODEOWNERS")).toContain("* @acme/platform");
    expect(read(dir, "switch.config.yaml")).toContain("address: https://flags.acme.dev\n");
  });

  it("prints the usage and exits 0 for --help and -h on every command", async () => {
    for (const argv of [["init", "--help"], ["check", "x", "-h"], ["provision", "--help"], ["github-app", "--help"], ["set", "--help"], ["-h"]]) {
      const c = capture();
      expect(await run(argv, c.io(tmp())), argv.join(" ")).toBe(0);
      expect(c.out.join("")).toContain("Usage:");
      expect(c.err.join("")).toBe("");
    }
  });

  it("does not prompt for answers given by flag", async () => {
    const asked: string[] = [];
    const c = capture({ prompt: async (q) => (asked.push(q), "") });
    expect(await run(FLAGS, c.io(tmp()))).toBe(0);
    expect(asked).toEqual([]);
  });

  it("needs repository and address without a terminal, and validates answers", async () => {
    const c = capture();
    expect(await run(["init", "site"], c.io(tmp()))).toBe(1);
    expect(c.err.join("")).toContain("--repository and --address required");
    expect(c.err.join("")).toContain("owner: required");
    for (const [flag, value] of [
      ["--address", "http://flags.acme.dev"],
      ["--repository", "acme"],
      ["--worker-name", "Bad_Name"],
      ["--project", "Web"],
      ["--environments", "dev,description"],
      ["--owner", "acme"],
    ] as const) {
      const args = [...FLAGS];
      args[args.indexOf(flag) + 1] = value;
      const dir = tmp();
      const bad = capture();
      expect(await run(args, bad.io(dir)), flag).toBe(1);
      expect(existsSync(join(dir, "site")), flag).toBe(false);
    }
  });

  it("renders deterministic files", () => {
    const answers = {
      repository: "acme/flags",
      address: "https://flags.acme.dev",
      workerName: "acme-switch",
      accountIdVar: "CLOUDFLARE_ACCOUNT_ID",
      project: "web",
      environments: ["dev", "prod"],
      owner: "@acme",
    };
    expect(renderInstance(answers, "1.2.3")).toEqual(renderInstance(answers, "1.2.3"));
    expect(renderInstance(answers, "1.2.3")["package.json"]).toContain("v1.2.3/plunz-switch-1.2.3.tgz");
  });
});
