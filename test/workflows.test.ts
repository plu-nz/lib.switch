/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packageVersion } from "../src/compiler/init.js";
import { callerWorkflows } from "../src/compiler/templates.js";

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
  it("are the four documented ones", () => {
    expect(reusable).toEqual(["instance-check.yml", "instance-deploy.yml", "instance-publish.yml", "instance-toggle.yml"]);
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

  it.each(reusable)("%s uses the instance's own dependencies and switch binary", (file) => {
    const text = read(file);
    expect(text).toContain("pnpm install --frozen-lockfile");
    expect(text).toContain("pnpm exec switch ");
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

  it("runs only on version tags, with read-only defaults and write rights on the one job", () => {
    expect(text).toMatch(/\non:\n {2}push:\n {4}tags: \['v\*'\]\n/);
    expect(text).not.toMatch(/\n {2}(pull_request|workflow_dispatch|schedule|workflow_call):/);
    expect(text).toMatch(/\npermissions:\n {2}contents: read\n/);
    expect(text).toMatch(/\n {4}permissions:\n {6}contents: write\n {6}id-token: write\n {6}attestations: write\n/);
    expect(text.match(/\bcontents: write\b/g)).toHaveLength(1);
    expect(text).not.toMatch(/^ {4}environment:/m);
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
    expect(text).toContain("subject-path: ${{ steps.tag.outputs.tarball }}");
    expect(text).toContain('gh release create "$TAG" "$TARBALL" "$TARBALL.sha256"');
    expect(text).toContain("--notes-file notes.md");
    expect(text).toContain("--prerelease");
    expect(text).not.toMatch(/softprops|ncipollo|action-gh-release/);
  });

  it("orders the checks before the attestation and the release", () => {
    const at = (s: string) => text.indexOf(s);
    expect(at("pnpm verify")).toBeLessThan(at("pnpm pack"));
    expect(at("git status --porcelain")).toBeLessThan(at("pnpm pack"));
    expect(at("pnpm pack")).toBeLessThan(at("attest-build-provenance"));
    expect(at("attest-build-provenance")).toBeLessThan(at("gh release create"));
  });
});

describe("caller workflows emitted by switch init", () => {
  const names = Object.keys(callers).sort();

  it("are ci, deploy, and toggle", () => {
    expect(names).toEqual(["ci.yml", "deploy.yml", "toggle.yml"]);
  });

  it.each(names)("%s pins the reusable workflows at the package version and nothing else", (name) => {
    const refs = usesOf(callers[name] as string);
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref).toMatch(
        new RegExp(`^plu-nz/lib\\.switch/\\.github/workflows/instance-(check|deploy|publish|toggle)\\.yml@v${version.replaceAll(".", "\\.")}$`),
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

  it("deploy publishes the snapshot, then deploys", () => {
    const text = callers["deploy.yml"] as string;
    expect(text).toMatch(/publish:\n {4}permissions:\n {6}contents: write\n {4}uses: [^\n]*instance-publish\.yml@/);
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
