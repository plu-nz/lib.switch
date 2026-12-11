/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { run, type CliIo } from "../src/compiler/run.js";

const root = fileURLToPath(new URL("../", import.meta.url));

// What this covers: `switch init` output passes `switch check`, compiles, and typechecks against
// the locally built package (dist/). What it does not cover: `pnpm install` from the release
// tarball, GitHub Actions, Cloudflare, and wrangler.
it("an initialised instance checks, compiles, and typechecks against the built package", async () => {
  const dir = mkdtempSync(join(tmpdir(), "switch-e2e-"));
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => void out.push(t),
    stderr: (t) => void err.push(t),
    env: {},
    cwd: dir,
  };
  const args = ["--repository", "acme/flags", "--address", "https://flags.acme.dev", "--project", "web"];
  expect(await run(["init", "site", ...args], io), err.join("")).toBe(0);
  expect(await run(["check", "site/flags"], io), err.join("")).toBe(0);
  expect(
    await run(["compile", "site/flags", "--out", "site/.switch/snapshot.json", "--revision", "local"], io),
    err.join(""),
  ).toBe(0);

  const modules = join(dir, "site", "node_modules");
  mkdirSync(join(modules, "@plunz"), { recursive: true });
  symlinkSync(root, join(modules, "@plunz", "switch"), "dir");
  symlinkSync(join(root, "node_modules", "@types"), join(modules, "@types"), "dir");
  const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
  execFileSync(process.execPath, [tsc, "--noEmit", "-p", join(dir, "site")], { stdio: "pipe" });
}, 60_000);
