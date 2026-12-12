/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { run, type CliIo } from "../src/compiler/run.js";

const root = fileURLToPath(new URL("../", import.meta.url));

// What this covers: `switch init` output passes `switch check`, compiles, and typechecks against
// the locally built package (dist/). What it does not cover: `pnpm install` from the release
// tarball, GitHub Actions, Cloudflare, and wrangler.
it("an initialised instance checks, compiles (snapshot and instance.json), and typechecks against the built package", async () => {
  const dir = mkdtempSync(join(tmpdir(), "switch-e2e-"));
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => void out.push(t),
    stderr: (t) => void err.push(t),
    env: {},
    cwd: dir,
  };
  const args = ["--repository", "acme/flags", "--address", "https://flags.acme.dev", "--project", "web", "--owner", "@acme"];
  expect(await run(["init", "site", ...args], io), err.join("")).toBe(0);
  expect(await run(["check", "site/flags"], io), err.join("")).toBe(0);
  expect(
    await run(["compile", "site/flags", "--out", "site/.switch/snapshot.json", "--revision", "local"], io),
    err.join(""),
  ).toBe(0);

  // The entry enables the panel: it imports instance.json, which `compile` wrote next to the snapshot.
  const entry = readFileSync(join(dir, "site", "src", "index.ts"), "utf8");
  expect(entry).toContain('import instance from "../.switch/instance.json"');
  expect(entry).toContain("createSwitchWorker(snapshot, { instance })");
  expect(existsSync(join(dir, "site", ".switch", "instance.json"))).toBe(true);
  expect(JSON.parse(readFileSync(join(dir, "site", ".switch", "instance.json"), "utf8"))).toMatchObject({
    repository: "acme/flags",
    address: "https://flags.acme.dev",
  });
  expect(readFileSync(join(dir, "site", ".gitignore"), "utf8")).toContain(".switch/");
  expect(readFileSync(join(dir, "site", "README.md"), "utf8")).toContain("switch provision --panel");
  const modules = join(dir, "site", "node_modules");
  mkdirSync(join(modules, "@plunz"), { recursive: true });
  symlinkSync(root, join(modules, "@plunz", "switch"), "dir");
  symlinkSync(join(root, "node_modules", "@types"), join(modules, "@types"), "dir");
  const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
  execFileSync(process.execPath, [tsc, "--noEmit", "-p", join(dir, "site")], { stdio: "pipe" });
}, 60_000);
