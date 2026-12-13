/// <reference types="node" />
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { packageVersion } from "../src/compiler/init.js";
import { callerWorkflows } from "../src/compiler/templates.js";
import { FLAG_RE, PROJECT_RE } from "../src/contract.js";

// Untrusted expressions must reach a shell only through env: variables.
const UNTRUSTED = /\$\{\{[^}]*(inputs\.|github\.event\.|github\.head_ref|github\.actor)/;

/** Returns the lines that belong to `run:` scripts (inline or block). */
function runLines(text: string): string[] {
  const out: string[] = [];
  let blockIndent = -1;
  for (const line of text.split("\n")) {
    const indent = line.length - line.trimStart().length;
    if (blockIndent >= 0) {
      if (line.trim() === "" || indent > blockIndent) {
        out.push(line);
        continue;
      }
      blockIndent = -1;
    }
    const m = /^(\s*)(?:- )?run:\s*(.*)$/.exec(line);
    if (!m) continue;
    const rest = (m[2] ?? "").trim();
    if (rest === "" || rest.startsWith("|") || rest.startsWith(">")) {
      blockIndent = line.indexOf("run:");
    } else {
      out.push(rest);
    }
  }
  return out;
}

function usesOf(text: string): string[] {
  return [...text.matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)].map((m) => m[1] as string);
}

const dir = new URL("../.github/workflows/", import.meta.url);
const reusable = readdirSync(dir)
  .filter((f) => f.startsWith("instance-") && f.endsWith(".yml"))
  .sort();
const version = packageVersion();
const callers = callerWorkflows(version);
const read = (file: string) => readFileSync(new URL(file, dir), "utf8");

describe("workflow scanner", () => {
  it("flags interpolation inside inline and block run scripts", () => {
    const bad =
      "steps:\n  - run: echo ${{ inputs.x }}\n  - run: |\n      echo ${{ github.event.inputs.y }}\n";
    expect(runLines(bad).filter((l) => UNTRUSTED.test(l))).toHaveLength(2);
  });

  it("allows expressions in env and with", () => {
    const ok = "steps:\n  - env:\n      P: ${{ inputs.p }}\n    run: |\n      echo \"$P\"\n";
    expect(runLines(ok).filter((l) => UNTRUSTED.test(l))).toEqual([]);
  });
});

describe("reusable workflows", () => {
  it("are the five documented ones", () => {
    expect(reusable).toEqual([
      "instance-check.yml",
      "instance-cleanup.yml",
      "instance-deploy.yml",
      "instance-publish.yml",
      "instance-toggle.yml",
    ]);
  });

  it.each(reusable)("%s is workflow_call only, with minimal permissions and no environment", (file) => {
    const text = read(file);
    expect(text).toMatch(/\non:\n {2}workflow_call:/);
    expect(text).not.toMatch(/\n {2}(push|pull_request|workflow_dispatch|schedule):/);
    expect(text).toMatch(/\npermissions:\n {2}contents: read\n/);
    expect(text).not.toMatch(/^ {4}environment:/m);
    expect(text).not.toContain("secrets: inherit");
  });

  it.each(reusable)("%s pins every action by commit SHA", (file) => {
    for (const ref of usesOf(read(file))) {
      expect(ref, ref).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
    }
  });

  it.each(reusable)("%s never interpolates untrusted values into run scripts", (file) => {
    expect(runLines(read(file)).filter((l) => UNTRUSTED.test(l))).toEqual([]);
  });

  // cleanup checks nothing out and installs nothing: it only calls the GitHub API.
  it.each(reusable.filter((f) => f !== "instance-cleanup.yml"))("%s uses the instance's own dependencies and switch binary", (file) => {
    const text = read(file);
    expect(text).toContain("pnpm install --frozen-lockfile");
    expect(text).toContain("pnpm exec switch ");
  });

  it("cleanup deletes only same-repository switch/ branches, treats 404 and 422 as done, and runs no pull request code", () => {
    const text = read("instance-cleanup.yml");
    expect(text).toContain("if: github.event_name == 'pull_request' && github.event.action == 'closed'");
    expect(text).toContain('[ "$HEAD_REPOSITORY" != "$REPOSITORY" ]');
    expect(text).toContain("^switch/[A-Za-z0-9._/-]+$");
    expect(text).toContain('gh api -X DELETE "repos/$REPOSITORY/git/refs/heads/$HEAD_REF"');
    expect(text).toContain("'\\(HTTP (404|422)\\)'");
    expect(usesOf(text)).toEqual([]);
    expect(text).not.toContain("checkout");
    expect(text).toMatch(/\n {4}permissions:\n {6}contents: write\n/);
    for (const name of ["GH_TOKEN", "HEAD_REPOSITORY", "HEAD_REF"]) expect(text).toMatch(new RegExp(`env:[\\s\\S]*${name}: \\$\\{\\{`));
  });

  it("deploy reads address, Worker name, and account variable from the config", () => {
    const text = read("instance-deploy.yml");
    for (const key of ["address", "worker_name", "account_id_var"]) {
      expect(text).toContain(`pnpm exec switch config get ${key}`);
    }
    expect(text).toContain("vars[steps.cfg.outputs.account_id_var]");
    expect(text).toContain('pnpm exec wrangler deploy --name "$WORKER_NAME"');
    expect(text).toContain('--revision "$DEPLOY_SHA"');
    expect(text).toMatch(/CLOUDFLARE_API_TOKEN:\n\s+description:[^\n]*\n\s+required: false/);
  });

  it("deploy polls /healthz for 120 s and writes the job summary", () => {
    const text = read("instance-deploy.yml");
    expect(text).toContain("deadline=$((SECONDS + 120))");
    expect(text).toContain('"$ADDRESS/healthz"');
    expect(text).toContain('>> "$GITHUB_STEP_SUMMARY"');
    expect(text).toContain("exit 1");
  });

  it("deploy keeps its own concurrency group and warns callers off it", () => {
    const text = read("instance-deploy.yml");
    expect(text).toMatch(/\nconcurrency:\n {2}group: switch-deploy\n {2}cancel-in-progress: false/);
    expect(text).toContain("Do not set the same group in a calling workflow");
  });

  it("toggle validates the environment against the config and commits as the dispatching user", () => {
    const text = read("instance-toggle.yml");
    expect(text).toContain('environments=$(pnpm exec switch config get environments)');
    expect(text).toContain('grep -Fxq -- "$ENVIRONMENT"');
    expect(text).toContain('git config user.name "$ACTOR"');
    expect(text).toContain('git config user.email "${ACTOR_ID}+${ACTOR}@users.noreply.github.com"');
    expect(text).toContain("if: github.ref == 'refs/heads/main'");
    expect(text).toMatch(/permissions:\n {6}contents: write/);
    expect(text).toMatch(/group: switch-edit/);
  });

  it("toggle makes rollout optional, validates it, and fails when nothing changes", () => {
    const text = read("instance-toggle.yml");
    const block = /\n {6}rollout:\n((?: {8}.*\n)+)/.exec(text)?.[1] ?? "";
    expect(block).toContain("required: false");
    expect(text).toContain("rollout must be empty or an integer from 0 to 100");
    expect(text).toContain('[ "$FLAG_ENABLED" = "unchanged" ] && [ -z "$ROLLOUT" ]');
    expect(text).toContain('switch set flags "${args[@]}"');
  });

  it("deploy does nothing unless the runtime is cloudflare", () => {
    const text = read("instance-deploy.yml");
    expect(text).toContain('runtime=$(pnpm exec switch config get runtime)');
    expect(text).toContain('if [ "$runtime" != "cloudflare" ]');
    for (const step of ["Validate and compile", "Deploy", "Measure propagation"]) {
      expect(text, step).toMatch(new RegExp(`- name: ${step}\\n {8}if: steps\\.cfg\\.outputs\\.runtime == 'cloudflare'`));
    }
  });

  it("check typechecks and tests only for the cloudflare runtime", () => {
    const text = read("instance-check.yml");
    for (const step of ["Typecheck", "Test"]) {
      expect(text, step).toMatch(new RegExp(`- name: ${step}\\n {8}if: steps\\.cfg\\.outputs\\.runtime == 'cloudflare'`));
    }
  });

  it("check runs switch check, compile, typecheck, and tests", () => {
    const text = read("instance-check.yml");
    for (const step of [
      "switch check flags",
      "switch compile flags --out .switch/snapshot.json",
      "tsc --noEmit",
      "vitest run",
    ]) {
      expect(text).toContain(step);
    }
  });
});

describe("instance-toggle.yml input parsing", () => {
  const text = read("instance-toggle.yml");
  const workflow = parse(text) as {
    on: { workflow_call: { inputs: Record<string, { required?: boolean; default?: string; type: string }> } };
    jobs: { edit: { steps: { id?: string; run?: string; env?: Record<string, string> }[] } };
  };
  const step = workflow.jobs.edit.steps.find((s) => s.id === "inputs");
  const bin = mkdtempSync(join(tmpdir(), "switch-toggle-bin-"));
  writeFileSync(join(bin, "pnpm"), '#!/bin/sh\nprintf "dev\\nprod\\n"\n');
  chmodSync(join(bin, "pnpm"), 0o755);
  /** Runs the "Validate inputs" step with the given inputs; returns its exit code, outputs and annotations. */
  function validate(inputs: Partial<Record<"TARGET" | "PROJECT" | "FLAG" | "ENVIRONMENT" | "FLAG_ENABLED" | "ROLLOUT", string>>) {
    const dir = mkdtempSync(join(tmpdir(), "switch-toggle-run-"));
    const output = join(dir, "output");
    writeFileSync(output, "");
    const env = { TARGET: "", PROJECT: "", FLAG: "", ENVIRONMENT: "dev", FLAG_ENABLED: "true", ROLLOUT: "", ...inputs };
    const r = spawnSync("bash", ["-c", step?.run ?? "exit 99"], {
      env: { PATH: `${bin}:${process.env["PATH"] ?? ""}`, GITHUB_OUTPUT: output, ...env },
      encoding: "utf8",
    });
    return { code: r.status, out: readFileSync(output, "utf8"), message: r.stdout };
  }
  it("takes the flag as target, or as project and flag, never both and never neither", () => {
    expect(validate({ TARGET: "stock/new_ui" })).toMatchObject({ code: 0, out: "project=stock\nflag=new_ui\n" });
    expect(validate({ PROJECT: "stock", FLAG: "new_ui" })).toMatchObject({ code: 0, out: "project=stock\nflag=new_ui\n" });
    expect(validate({ TARGET: "stock/new_ui", PROJECT: "stock", FLAG: "new_ui" }).code).toBe(1);
    expect(validate({ PROJECT: "stock" }).code).toBe(1);
    expect(validate({}).code).toBe(1);
  });
  it("rejects a target that is not project/flag, and the no-flags placeholder with a clear error", () => {
    for (const bad of ["stock", "stock/", "/flag", "Stock/flag", "stock/Flag", "stock/a/b", "stock/new-ui", "a b/c", "stock/x;id"]) {
      expect(validate({ TARGET: bad }).code, bad).toBe(1);
    }
    const none = validate({ TARGET: "(no flags)" });
    expect(none.code).toBe(1);
    expect(none.message).toContain("no flags yet");
  });
  it("accepts an empty rollout (keep), 0, 50 and 100; rejects 101, non-integers and signs", () => {
    expect(validate({ TARGET: "stock/a", ROLLOUT: "" }).code).toBe(0);
    for (const ok of ["0", "50", "100"]) expect(validate({ TARGET: "stock/a", ROLLOUT: ok }).code, ok).toBe(0);
    for (const bad of ["101", "50.5", "5.0", "-1", "+5", "1e2", "abc", "1000", " 5"]) {
      expect(validate({ TARGET: "stock/a", ROLLOUT: bad }).code, bad).toBe(1);
    }
  });
  it("needs a change: enabled true or false, or a rollout", () => {
    expect(validate({ TARGET: "stock/a", FLAG_ENABLED: "unchanged", ROLLOUT: "" }).code).toBe(1);
    expect(validate({ TARGET: "stock/a", FLAG_ENABLED: "unchanged", ROLLOUT: "0" }).code).toBe(0);
    expect(validate({ TARGET: "stock/a", FLAG_ENABLED: "maybe" }).code).toBe(1);
    expect(validate({ TARGET: "stock/a", ENVIRONMENT: "staging" }).code).toBe(1);
  });
  it("keeps project and flag optional for existing callers and adds an optional target", () => {
    const inputs = workflow.on.workflow_call.inputs;
    for (const name of ["target", "project", "flag"]) expect(inputs[name], name).toMatchObject({ required: false, default: "" });
    expect(inputs["rollout"]).toMatchObject({ type: "string", default: "" });
  });
  it("uses the same project and flag patterns as the contract", () => {
    const re = `^(${PROJECT_RE.source.slice(1, -1)})/(${FLAG_RE.source.slice(1, -1)})$`;
    expect(step?.run).toContain(re);
  });
  it("passes untrusted inputs only through env, to the edit step as step outputs", () => {
    expect(runLines(text).filter((l) => UNTRUSTED.test(l))).toEqual([]);
    expect(text).toContain("PROJECT: ${{ steps.inputs.outputs.project }}");
    expect(text).toContain("FLAG: ${{ steps.inputs.outputs.flag }}");
  });
});
describe("instance-publish.yml", () => {
  const text = read("instance-publish.yml");
  const script = runLines(text).join("\n");

  it("shares the switch-deploy group, never cancels, and warns callers off the group", () => {
    expect(text).toMatch(/\nconcurrency:\n {2}group: switch-deploy\n {2}cancel-in-progress: false/);
    expect(text).toContain("Do not set the same group in a calling workflow");
  });

  it("writes only through the one job that has contents: write, and never keeps the token in git config", () => {
    expect(text.match(/\bcontents: write\b/g)).toHaveLength(1);
    expect(text).toMatch(/\n {4}permissions:\n {6}contents: write\n/);
    expect(text).toContain("persist-credentials: false");
    expect(text).not.toContain("persist-credentials: true");
    expect(text).toContain("http.https://github.com/.extraheader=");
    expect(text).toContain('echo "::add-mask::$auth"');
    expect(text).not.toMatch(/\$\{\{\s*(secrets\.|github\.token)[^}]*\}\}[^\n]*\n[^\n]*run:/);
    expect(runLines(text).filter((l) => /\$\{\{/.test(l))).toEqual([]);
  });

  it("commits on top of the branch head and never force-pushes", () => {
    expect(script).not.toMatch(/--force|--force-with-lease|push\s+(-\w*f|\+)|\+HEAD:|reset --hard|--delete/);
    expect(script).toContain('git worktree add --detach "$RUNNER_TEMP/branch" "origin/$BRANCH"');
    expect(script).toContain('push origin "HEAD:refs/heads/$BRANCH"');
    expect(script).toContain('commit -q -m "snapshot $SHA"');
  });

  it("skips the commit when nothing changed", () => {
    expect(script).toContain("diff --cached --quiet");
    expect(script).toContain("Snapshot branch is already up to date.");
  });

  it("refuses a revision that does not descend from the published one, and a branch that is not a snapshot branch", () => {
    expect(script).toContain('git merge-base --is-ancestor "$published" "$SHA"');
    expect(script).toContain("refusing to roll the branch back");
    expect(script).toContain("refusing to overwrite it");
    expect(text).toContain("fetch-depth: 0");
  });

  it("does nothing without snapshot_branch, and validates before it publishes", () => {
    expect(script).toContain("pnpm exec switch config get snapshot_branch || true");
    expect((text.match(/if: steps\.cfg\.outputs\.branch != ''/g) ?? []).length).toBe(2);
    expect(text.indexOf("switch check flags")).toBeLessThan(text.indexOf("--branch-dir"));
    expect(script).toContain('--revision "$sha" --branch-dir "$RUNNER_TEMP/layout"');
  });
});

describe("instance.json in instance CI", () => {
  // `switch compile flags --out .switch/snapshot.json` finds switch.config.yaml in the parent of
  // flags/ and writes .switch/instance.json next to the snapshot; the entry imports it, so the
  // typecheck that follows needs it. A --config flag would break that default.
  it.each(["instance-check.yml", "instance-deploy.yml"])("%s compiles before it typechecks, with the default config path", (file) => {
    const text = readFileSync(new URL(file, dir), "utf8");
    const compile = text.indexOf("switch compile flags --out .switch/snapshot.json");
    const tsc = text.indexOf("tsc --noEmit");
    expect(compile).toBeGreaterThan(-1);
    expect(tsc).toBeGreaterThan(compile);
    expect(text).not.toMatch(/switch compile[^\n]*--config/);
  });
});
describe("config get inside scripts", () => {
  it.each(reusable)("%s runs every `config get` in a strict script and never inside echo", (file) => {
    const text = read(file);
    for (const line of text.split("\n")) {
      if (/echo .*\$\(pnpm exec switch config get/.test(line)) throw new Error(`unchecked config get: ${line.trim()}`);
    }
    if (/\$\(pnpm exec switch config get/.test(text)) expect(text).toContain("set -euo pipefail");
  });

  it("deploy fails on an empty config value", () => {
    expect(read("instance-deploy.yml")).toContain("::error::switch.config.yaml has an empty");
  });
});

describe("release.yml", () => {
  const text = read("release.yml");
  const releaseJob = text.slice(text.indexOf("\n  release:\n"), text.indexOf("\n  pages:\n"));
  const pagesJob = text.slice(text.indexOf("\n  pages:\n"));

  it("runs only on version tags, with read-only defaults and write rights on the one job", () => {
    expect(text).toMatch(/\non:\n {2}push:\n {4}tags: \['v\*'\]\n/);
    expect(text).not.toMatch(/\n {2}(pull_request|workflow_dispatch|schedule|workflow_call):/);
    expect(text).toMatch(/\npermissions:\n {2}contents: read\n/);
    expect(releaseJob).toMatch(/\n {4}permissions:\n {6}contents: write\n {6}id-token: write\n {6}attestations: write\n/);
    expect(text.match(/\bcontents: write\b/g)).toHaveLength(1);
    expect(releaseJob).not.toMatch(/^ {4}environment:/m);
    expect(releaseJob).not.toMatch(/pages: write/);
  });

  it("pins every action by commit SHA, including the attestation action", () => {
    const refs = usesOf(text);
    for (const ref of refs) expect(ref, ref).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
    expect(refs.some((r) => r.startsWith("actions/attest-build-provenance@"))).toBe(true);
  });

  it("never interpolates untrusted values into run scripts", () => {
    expect(runLines(text).filter((l) => UNTRUSTED.test(l))).toEqual([]);
    expect(runLines(text).filter((l) => /\$\{\{/.test(l))).toEqual([]);
  });

  it("verifies the tag, the tree, and the tarball, then releases with gh", () => {
    expect(text).toContain('"$TAG" != "v$version"');
    expect(text).toContain("pnpm install --frozen-lockfile");
    expect(text).toContain("pnpm verify");
    expect(text).toContain("pnpm build");
    expect(text).toContain("git status --porcelain");
    expect(text).toContain("pnpm pack");
    expect(text).toContain('sha256sum "$TARBALL"');
    expect(text).toMatch(/subject-path: \|\n\s+\$\{\{ steps\.tag\.outputs\.tarball \}\}\n\s+pydist\/\*\.whl\n\s+pydist\/\*\.tar\.gz\n/);
    expect(text).toContain('gh release create "$TAG" "$TARBALL" "$TARBALL.sha256" pydist/*.whl pydist/*.tar.gz pydist/*.sha256');
    expect(text).toContain("--notes-file notes.md");
    expect(text).toContain("--prerelease");
    expect(text).not.toMatch(/softprops|ncipollo|action-gh-release/);
  });

  it("checks the Python version against package.json and builds the distributions exactly once", () => {
    expect(text).toContain("python/pyproject.toml version $pyversion does not match package.json version $version");
    expect(text).toContain("sed -E 's/-(a|b|rc)\\.?([0-9]+)$/\\1\\2/'");
    expect(text.match(/python -m build/g)).toHaveLength(1);
    expect(text).toContain("python -m build --outdir pydist python");
    expect(text).toContain('test -f "pydist/plunz_switch-$PYVERSION-py3-none-any.whl"');
    expect(text).toContain('sha256sum "$f" > "$f.sha256"');
    // the hashes, the attestation and the release all read pydist/, which nothing rebuilds
    expect(text.indexOf("python -m build")).toBeLessThan(text.indexOf("attest-build-provenance"));
    expect(text.indexOf("python -m build")).toBeLessThan(text.indexOf("gh release create"));
    expect(text).toContain("python -m pip install build==1.6.1");
  });

  it("has a pages job with the only Pages rights, after the release, that never enables Pages", () => {
    expect(pagesJob).toMatch(/\n {4}needs: release\n/);
    expect(pagesJob).toMatch(/\n {4}permissions:\n {6}contents: read\n {6}pages: write\n {6}id-token: write\n/);
    expect(text.match(/\bpages: write\b/g)).toHaveLength(1);
    expect(text.match(/\bid-token: write\b/g)).toHaveLength(2);
    expect(pagesJob).toMatch(/environment:\n {6}name: github-pages\n/);
    expect(pagesJob).toMatch(/concurrency:\n {6}group: pages\n {6}cancel-in-progress: false/);
    expect(pagesJob).toMatch(/actions\/upload-pages-artifact@[0-9a-f]{40}/);
    expect(pagesJob).toMatch(/actions\/deploy-pages@[0-9a-f]{40}/);
    expect(pagesJob).toContain("GitHub Pages is not enabled for $REPO");
    expect(pagesJob).toContain("never changes repository settings");
    // enabling is documented in a message only: no write call to the Pages API runs
    expect(runLines(pagesJob).filter((l) => /gh api[^\n]*(-X|--method)\s+(POST|PUT|PATCH|DELETE)/.test(l) && !/echo/.test(l))).toEqual([]);
    expect(pagesJob).toContain("gh api --paginate --slurp");
    expect(pagesJob).toContain("node scripts/pages-index.mjs releases.json site");
  });

  it("orders the checks before the attestation and the release", () => {
    const at = (s: string) => text.indexOf(s);
    expect(at("pnpm verify")).toBeLessThan(at("pnpm pack"));
    expect(at("git status --porcelain")).toBeLessThan(at("pnpm pack"));
    expect(at("pnpm pack")).toBeLessThan(at("attest-build-provenance"));
    expect(at("attest-build-provenance")).toBeLessThan(at("gh release create"));
  });
});

describe("image.yml", () => {
  const text = read("image.yml");
  it("tags a version tag with the bare version, and gives latest to stable tags only", () => {
    expect(text).toContain("tags: type=semver,pattern={{version}}");
    expect(text).toContain("flavor: latest=auto");
    expect(text).not.toMatch(/type=raw,value=latest|latest=true/);
    for (const ref of usesOf(text)) expect(ref, ref).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
    expect(text).toMatch(/push: \$\{\{ startsWith\(github\.ref, 'refs\/tags\/v'\) \}\}/);
  });
});

describe("package versions", () => {
  it("python/pyproject.toml has the version of package.json in PEP 440 form", () => {
    const py = /^version = "([^"]+)"/m.exec(readFileSync(new URL("../python/pyproject.toml", import.meta.url), "utf8"))?.[1];
    expect(py).toBe(version.replace(/-(a|b|rc)\.?(\d+)$/, "$1$2"));
  });
});

describe("caller workflows emitted by switch init", () => {
  const names = Object.keys(callers).sort();

  it("are ci, cleanup, deploy, and toggle", () => {
    expect(names).toEqual(["cleanup.yml", "deploy.yml", "integration.yml", "toggle.yml"]);
  });

  it.each(names)("%s pins the reusable workflows at the package version and nothing else", (name) => {
    const refs = usesOf(callers[name] as string);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref).toMatch(
        new RegExp(`^plu-nz/lib\\.switch/\\.github/workflows/instance-(check|cleanup|deploy|publish|toggle)\\.yml@v${version.replaceAll(".", "\\.")}$`),
      );
    }
  });

  it.each(names)("%s calls workflows that exist, with minimal permissions and no inherit", (name) => {
    const text = callers[name] as string;
    for (const ref of usesOf(text)) {
      const file = /workflows\/([\w-]+\.yml)@/.exec(ref)?.[1] as string;
      expect(reusable).toContain(file);
    }
    expect(text).toMatch(/\npermissions:\n {2}contents: read\n/);
    expect(text).not.toContain("secrets: inherit");
    expect(text).not.toMatch(/^ {4}environment:/m);
    expect(text).not.toMatch(/^\s*concurrency:/m);
    expect(runLines(text).filter((l) => UNTRUSTED.test(l))).toEqual([]);
  });

  it("deploy and toggle pass the Cloudflare secret explicitly", () => {
    for (const name of ["deploy.yml", "toggle.yml"]) {
      expect(callers[name]).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    }
  });

  it("cleanup runs when a pull request closes, with write access on its job only", () => {
    const text = callers["cleanup.yml"] as string;
    expect(text).toMatch(/\non:\n {2}pull_request:\n {4}types: \[closed\]\n/);
    expect(text).toMatch(/cleanup:\n {4}permissions:\n {6}contents: write\n {4}uses: [^\n]*instance-cleanup\.yml@/);
  });

  it("deploy runs only on pushes to main, with no manual trigger", () => {
    const text = callers["deploy.yml"] as string;
    expect(text).toMatch(/\non:\n {2}push:\n {4}branches: \[main\]\n\npermissions:/);
    expect(text).not.toContain("workflow_dispatch");
    expect(callers["toggle.yml"]).toContain("workflow_dispatch:");
  });

  it("deploy checks, publishes the snapshot, then deploys", () => {
    const text = callers["deploy.yml"] as string;
    expect(text).toMatch(/check:\n {4}uses: [^\n]*instance-check\.yml@/);
    expect(text).toMatch(/publish:\n {4}needs: check\n {4}permissions:\n {6}contents: write\n {4}uses: [^\n]*instance-publish\.yml@/);
    expect(text).toMatch(/deploy:\n {4}needs: publish\n {4}permissions:\n {6}contents: read\n {4}uses: [^\n]*instance-deploy\.yml@/);
  });

  it("toggle toggles, publishes the toggled commit, then deploys it", () => {
    const text = callers["toggle.yml"] as string;
    expect(text).toMatch(/publish:\n {4}needs: toggle\n {4}permissions:\n {6}contents: write\n {4}uses: [^\n]*instance-publish\.yml@[^\n]*\n {4}with:\n {6}ref: \$\{\{ needs\.toggle\.outputs\.sha \}\}/);
    expect(text).toMatch(/deploy:\n {4}needs: \[toggle, publish\]\n/);
    expect(text.indexOf("instance-toggle.yml")).toBeLessThan(text.indexOf("instance-publish.yml"));
    expect(text.indexOf("instance-publish.yml")).toBeLessThan(text.indexOf("instance-deploy.yml"));
  });

  it("toggle offers enabled as unchanged/true/false, then deploys the toggled commit", () => {
    const text = callers["toggle.yml"] as string;
    expect(text).toMatch(/enabled:[\s\S]*?type: choice\n\s+options: \[unchanged, 'true', 'false'\]\n\s+default: unchanged/);
    expect(text).toContain("ref: ${{ needs.toggle.outputs.sha }}");
    expect(text).toMatch(/toggle:\n {4}permissions:\n {6}contents: write/);
  });
});
