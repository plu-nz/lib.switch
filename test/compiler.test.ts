/// <reference types="node" />
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import {
  CompileError,
  compileFiles,
  resolveRevision,
  serializeSnapshot,
  type SourceFile,
} from "../src/compiler/compile.js";
import { run } from "../src/compiler/run.js";
import { setFlag } from "../src/compiler/set.js";
import { TOKEN_RE } from "../src/contract.js";
import { sha256Hex } from "../src/rollout.js";

const REV = "0123456789abcdef0123456789abcdef01234567";
const fixtures = new URL("./fixtures/", import.meta.url);

function valid(): Record<string, unknown> {
  return {
    project: "stock",
    environments: ["dev", "prod"],
    flags: {
      opening_csv: {
        description: "Show the CSV import.",
        dev: { enabled: true, rollout: 100 },
        prod: { enabled: false },
      },
    },
  };
}

function problemsOf(text: string, name = "stock.yaml"): string[] {
  try {
    compileFiles([{ name, text }], REV);
  } catch (error) {
    if (error instanceof CompileError) return error.problems;
    throw error;
  }
  return [];
}

function problemsOfObject(mutate: (doc: Record<string, any>) => void): string[] {
  const doc = valid();
  mutate(doc);
  return problemsOf(stringify(doc));
}

function flag(doc: Record<string, any>): Record<string, any> {
  return doc["flags"].opening_csv;
}

describe("golden snapshot", () => {
  it("compiles the fixture directory to the expected bytes", () => {
    const dir = new URL("flags/", fixtures);
    const files: SourceFile[] = readdirSync(dir)
      .filter((n) => n.endsWith(".yaml"))
      .map((name) => ({ name, text: readFileSync(new URL(name, dir), "utf8") }));
    const out = serializeSnapshot(compileFiles(files, REV));
    expect(out + "\n").toBe(readFileSync(new URL("snapshot.golden.json", fixtures), "utf8"));
  });

  it("is deterministic regardless of file order and key order", () => {
    const a = compileFiles(
      [
        { name: "shop.yaml", text: "project: shop\nenvironments: [prod]\nflags: {}\n" },
        { name: "stock.yaml", text: stringify(valid()) },
      ],
      REV,
    );
    const reordered = valid();
    reordered["environments"] = ["prod", "dev"];
    const b = compileFiles(
      [
        { name: "stock.yaml", text: stringify(reordered) },
        { name: "shop.yaml", text: "flags: {}\nenvironments: [prod]\nproject: shop\n" },
      ],
      REV,
    );
    expect(serializeSnapshot(a)).toBe(serializeSnapshot(b));
  });

  it("drops descriptions and defaults rollout to 100", () => {
    const out = serializeSnapshot(compileFiles([{ name: "stock.yaml", text: stringify(valid()) }], REV));
    expect(out).not.toContain("description");
    expect(out).not.toContain("Show the CSV import");
    expect(JSON.parse(out).projects.stock.environments.prod.opening_csv).toEqual({ enabled: false, rollout: 100 });
  });
});

describe("schema violations", () => {
  const cases: [string, (d: Record<string, any>) => void][] = [
    ["missing project", (d) => delete d["project"]],
    ["project with uppercase", (d) => (d["project"] = "Stock")],
    ["project too long", (d) => (d["project"] = "a".repeat(32))],
    ["extra top-level key", (d) => (d["extra"] = 1)],
    ["missing environments", (d) => delete d["environments"]],
    ["empty environments", (d) => (d["environments"] = [])],
    ["duplicate environments", (d) => (d["environments"] = ["dev", "dev"])],
    ["reserved environment description", (d) => (d["environments"] = ["description"])],
    ["bad environment name", (d) => (d["environments"] = ["Dev"])],
    ["missing flags", (d) => delete d["flags"]],
    ["bad flag name", (d) => (d["flags"]["Bad-Name"] = d["flags"].opening_csv)],
    [
      "more than 200 flags",
      (d) => {
        for (let i = 0; i < 201; i++) d["flags"][`f${i}`] = structuredClone(flag(d));
      },
    ],
    ["flag without description", (d) => delete flag(d)["description"]],
    ["empty description", (d) => (flag(d)["description"] = "")],
    ["description over 300 chars", (d) => (flag(d)["description"] = "x".repeat(301))],
    ["description not a string", (d) => (flag(d)["description"] = 5)],
    ["state without on", (d) => (flag(d)["dev"] = { rollout: 10 })],
    ["enabled not boolean", (d) => (flag(d)["dev"] = { enabled: "yes" })],
    ["rollout above 100", (d) => (flag(d)["dev"] = { enabled: true, rollout: 101 })],
    ["rollout below 0", (d) => (flag(d)["dev"] = { enabled: true, rollout: -1 })],
    ["rollout not integer", (d) => (flag(d)["dev"] = { enabled: true, rollout: 1.5 })],
    ["rollout a string", (d) => (flag(d)["dev"] = { enabled: true, rollout: "50" })],
    ["extra state key", (d) => (flag(d)["dev"] = { enabled: true, extra: 1 })],
    ["extra flag key", (d) => (flag(d)["Other"] = { enabled: true })],
  ];
  for (const [name, mutate] of cases) {
    it(name, () => {
      expect(problemsOfObject(mutate).length).toBeGreaterThan(0);
    });
  }

  it("accepts the 200-flag boundary and rollout 0 and 100", () => {
    expect(
      problemsOfObject((d) => {
        for (let i = 1; i < 200; i++) d["flags"][`f${i}`] = structuredClone(flag(d));
        flag(d)["dev"] = { enabled: true, rollout: 0 };
      }),
    ).toEqual([]);
  });

  it("rejects non-mapping documents", () => {
    expect(problemsOf("- a\n- b\n").length).toBeGreaterThan(0);
    expect(problemsOf("").length).toBeGreaterThan(0);
  });
});

describe("anchors and aliases", () => {
  const base = `project: stock
environments: [dev, prod]
flags:
  opening_csv:
    description: Show the CSV import.
`;

  it("rejects an alias that reuses a state", () => {
    const text = `${base}    dev: &s { enabled: true, rollout: 100 }\n    prod: *s\n`;
    expect(problemsOf(text)).toEqual(["stock.yaml: YAML: anchors and aliases are not allowed"]);
  });

  it("rejects an anchor without an alias, and a merge key", () => {
    expect(problemsOf(`${base}    dev: &s { enabled: true }\n    prod: { enabled: false }\n`)).toHaveLength(1);
    expect(problemsOf(`${base}    dev: &s { enabled: true }\n    prod: { <<: *s }\n`)).toHaveLength(1);
    expect(problemsOf(`&root\n${base}    dev: { enabled: true }\n    prod: { enabled: false }\n`)).toHaveLength(1);
  });

  it("accepts a file with neither", () => {
    expect(problemsOf(`${base}    dev: { enabled: true }\n    prod: { enabled: false }\n`)).toEqual([]);
  });
});

describe("cross-checks", () => {
  it("rejects a missing environment in a flag", () => {
    const p = problemsOfObject((d) => delete flag(d)["prod"]);
    expect(p.join("\n")).toContain(`missing environment "prod"`);
  });

  it("rejects an extra environment in a flag", () => {
    const p = problemsOfObject((d) => (flag(d)["staging"] = { enabled: true }));
    expect(p.join("\n")).toContain(`environment "staging" is not listed`);
  });

  it("rejects a filename that differs from project", () => {
    const p = problemsOf(stringify(valid()), "shop.yaml");
    expect(p.join("\n")).toContain(`must equal the file name "shop"`);
  });

  it("rejects duplicate projects across files", () => {
    // Same project in a.yaml and b.yaml: both fail the filename rule, and the second is a duplicate only when names match.
    const text = stringify(valid());
    const p = problemsOf(text, "a.yaml");
    expect(p.length).toBeGreaterThan(0);
    expect(() =>
      compileFiles(
        [
          { name: "stock.yaml", text },
          { name: "stock.yaml", text },
        ],
        REV,
      ),
    ).toThrow(/already defined/);
  });

  it("rejects duplicate YAML keys", () => {
    const text = "project: stock\nproject: stock\nenvironments: [dev]\nflags: {}\n";
    expect(problemsOf(text).join("\n")).toMatch(/YAML/);
    const nested =
      "project: stock\nenvironments: [dev]\nflags:\n  a_flag:\n    description: x\n    dev: { enabled: true }\n    dev: { enabled: false }\n";
    expect(problemsOf(nested).join("\n")).toMatch(/YAML/);
  });

  it("requires at least one file", () => {
    expect(() => compileFiles([], REV)).toThrow(CompileError);
  });
});

describe("revision precedence", () => {
  const A = "a".repeat(40);
  const B = "b".repeat(40);
  const C = "c".repeat(40);
  it("--revision wins", () => {
    expect(resolveRevision({ flag: A, githubSha: B, git: () => C })).toBe(A);
  });
  it("then GITHUB_SHA", () => {
    expect(resolveRevision({ githubSha: B, git: () => C })).toBe(B);
  });
  it("then git rev-parse HEAD", () => {
    expect(resolveRevision({ git: () => `${C}\n` })).toBe(C);
  });
  it("then local", () => {
    expect(resolveRevision({ git: () => undefined })).toBe("local");
    expect(resolveRevision({ githubSha: "", git: () => "" })).toBe("local");
  });
  it("rejects an invalid --revision", () => {
    expect(() => resolveRevision({ flag: "nope", git: () => undefined })).toThrow(CompileError);
  });
});

function capture(env: Record<string, string | undefined> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: (cwd: string) => ({
      stdout: (t: string) => void out.push(t),
      stderr: (t: string) => void err.push(t),
      env,
      cwd,
    }),
  };
}

function workDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "switch-test-"));
  cpSync(new URL("flags/", fixtures), join(dir, "flags"), { recursive: true });
  return dir;
}

describe("cli", () => {
  it("check succeeds and fails", async () => {
    const dir = workDir();
    const c = capture();
    expect(await run(["check", "flags"], c.io(dir))).toBe(0);
    expect(c.out.join("")).toContain("2 projects");
    writeFileSync(join(dir, "flags", "bad.yaml"), "project: bad\n");
    const c2 = capture();
    expect(await run(["check", "flags"], c2.io(dir))).toBe(1);
    expect(c2.err.join("")).toContain("bad.yaml");
  });

  it("compile writes the golden file with --revision", async () => {
    const dir = workDir();
    const c = capture({ GITHUB_SHA: "f".repeat(40) });
    const code = await run(["compile", "flags", "--out", ".switch/snapshot.json", "--revision", REV], c.io(dir));
    expect(code).toBe(0);
    expect(readFileSync(join(dir, ".switch", "snapshot.json"), "utf8")).toBe(
      readFileSync(new URL("snapshot.golden.json", fixtures), "utf8"),
    );
  });

  it("compile uses GITHUB_SHA, then local outside a git repo", async () => {
    const dir = workDir();
    const c = capture({ GITHUB_SHA: "f".repeat(40) });
    await run(["compile", "flags", "--out", "a.json"], c.io(dir));
    expect(JSON.parse(readFileSync(join(dir, "a.json"), "utf8")).revision).toBe("f".repeat(40));
    const c2 = capture({});
    await run(["compile", "flags", "--out", "b.json"], c2.io(dir));
    expect(JSON.parse(readFileSync(join(dir, "b.json"), "utf8")).revision).toBe("local");
  });

  it("compile reports errors and writes nothing", async () => {
    const dir = workDir();
    writeFileSync(join(dir, "flags", "bad.yaml"), "project: bad\n");
    const c = capture();
    expect(await run(["compile", "flags", "--out", "x.json"], c.io(dir))).toBe(1);
    expect(readdirSync(dir)).not.toContain("x.json");
  });

  it("compile rejects a bogus --revision as a usage error", async () => {
    const dir = workDir();
    for (const bad of ["bogus", "ABCDEF" + "0".repeat(34), "abc"]) {
      const c = capture();
      expect(await run(["compile", "flags", "--out", "x.json", "--revision", bad], c.io(dir))).toBe(2);
      expect(c.err.join("")).toContain("--revision");
    }
    expect(readdirSync(dir)).not.toContain("x.json");
  });

  it("check and compile reject .yml files", async () => {
    const dir = workDir();
    writeFileSync(join(dir, "flags", "extra.yml"), "project: extra\n");
    for (const args of [["check", "flags"], ["compile", "flags", "--out", "x.json"]]) {
      const c = capture();
      expect(await run(args, c.io(dir))).toBe(1);
      expect(c.err.join("")).toContain("extra.yml: unsupported extension; rename it to extra.yaml");
    }
    expect(readdirSync(dir)).not.toContain("x.json");
  });

  it("set validates names before building any path", async () => {
    const dir = workDir();
    const before = readFileSync(join(dir, "flags", "stock.yaml"), "utf8");
    const ok = ["--project", "stock", "--env", "prod", "--flag", "opening_csv", "--enabled", "true"];
    const swap = (name: string, value: string): string[] => {
      const copy = [...ok];
      copy[copy.indexOf(name) + 1] = value;
      return copy;
    };
    const cases = [
      swap("--project", "../x"),
      swap("--project", "Stock"),
      swap("--project", "stock/../stock"),
      swap("--env", "Prod"),
      swap("--env", "description"),
      swap("--env", "../prod"),
      swap("--flag", "Opening-CSV"),
      swap("--flag", "../x"),
    ];
    for (const args of cases) {
      const c = capture();
      expect(await run(["set", "flags", ...args], c.io(dir))).toBe(2);
      expect(c.err.join("")).toMatch(/invalid (project|environment|flag)/);
    }
    expect(readFileSync(join(dir, "flags", "stock.yaml"), "utf8")).toBe(before);
  });

  it("token prints token, hash and secret name, and writes nothing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "switch-test-"));
    const c = capture();
    expect(await run(["token", "stock", "prod"], c.io(dir))).toBe(0);
    const text = c.out.join("");
    const token = /token:\s+(\S+)/.exec(text)?.[1] ?? "";
    expect(token).toMatch(TOKEN_RE);
    expect(/hash:\s+(\S+)/.exec(text)?.[1]).toBe(await sha256Hex(token));
    expect(/secret:\s+(\S+)/.exec(text)?.[1]).toBe("SWITCH_TOKEN_STOCK_PROD");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("token rejects bad names and usage errors exit 2", async () => {
    const c = capture();
    expect(await run(["token", "Stock", "prod"], c.io("/"))).toBe(2);
    expect(await run(["token", "stock", "description"], c.io("/"))).toBe(2);
    expect(await run(["nope"], c.io("/"))).toBe(2);
    expect(await run(["compile", "flags"], c.io("/"))).toBe(2);
  });

  it("set updates the file and keeps comments", async () => {
    const dir = workDir();
    const c = capture();
    const args = ["set", "flags", "--project", "stock", "--env", "prod", "--flag", "opening_csv", "--enabled", "true", "--rollout", "25"];
    expect(await run(args, c.io(dir))).toBe(0);
    const text = readFileSync(join(dir, "flags", "stock.yaml"), "utf8");
    expect(text).toContain("# Stock flags (fixture).");
    expect(text).toContain("# rollout defaults to 100");
    const snap = compileFiles([{ name: "stock.yaml", text }], REV);
    expect(snap.projects["stock"]?.environments["prod"]?.["opening_csv"]).toEqual({ enabled: true, rollout: 25 });
  });

  it("set rejects unknown flags and invalid values", async () => {
    const dir = workDir();
    const c = capture();
    const base = ["set", "flags", "--project", "stock", "--env", "prod"];
    expect(await run([...base, "--flag", "nope", "--enabled", "true"], c.io(dir))).toBe(1);
    expect(await run([...base, "--flag", "opening_csv", "--rollout", "101"], c.io(dir))).toBe(1);
    expect(await run([...base, "--flag", "opening_csv", "--rollout", "abc"], c.io(dir))).toBe(2);
    expect(await run([...base, "--flag", "opening_csv", "--enabled", "maybe"], c.io(dir))).toBe(2);
    expect(await run([...base, "--flag", "opening_csv"], c.io(dir))).toBe(1);
  });
});

describe("set", () => {
  const source = readFileSync(new URL("flags/stock.yaml", fixtures), "utf8");

  it("changes only the targeted line", () => {
    const next = setFlag(source, { name: "stock.yaml", project: "stock", env: "dev", flag: "new_scanner", enabled: false });
    const before = source.split("\n");
    const after = next.split("\n");
    expect(after.length).toBe(before.length);
    const changed = before.flatMap((line, i) => (line === after[i] ? [] : [[line, after[i]]]));
    expect(changed).toEqual([["    dev:  { enabled: true, rollout: 40 }", "    dev:  { enabled: false, rollout: 40 }"]]);
  });

  it("adds rollout to a state that has none, keeping the comment", () => {
    const next = setFlag(source, { name: "stock.yaml", project: "stock", env: "prod", flag: "opening_csv", rollout: 50 });
    expect(next).toContain("# rollout defaults to 100");
    expect(next).toContain("rollout: 50");
  });

  it("does not wrap long descriptions", () => {
    const long = source.replace("New barcode scanner.", "word ".repeat(40).trim());
    const next = setFlag(long, { name: "stock.yaml", project: "stock", env: "dev", flag: "new_scanner", enabled: false });
    expect(next).toContain("word ".repeat(40).trim());
  });

  it("rejects a project mismatch and unknown environment", () => {
    expect(() => setFlag(source, { name: "stock.yaml", project: "shop", env: "dev", flag: "new_scanner", enabled: true })).toThrow(CompileError);
    expect(() => setFlag(source, { name: "stock.yaml", project: "stock", env: "qa", flag: "new_scanner", enabled: true })).toThrow(CompileError);
  });
});

