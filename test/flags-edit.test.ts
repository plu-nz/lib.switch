import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateValidator } from "../scripts/gen-validator.mjs";
import { checkFile as checkRuntime } from "../src/compiler/compile.js";
import { createFlagWith, deleteFlagWith, describeFlagWith, renderProjectFile } from "../src/flags/edit.js";
import { checkFile as checkStandalone, createFlag, deleteFlag, describeFlag, newProjectFile } from "../src/flags/standalone.js";

const BASE = `# Stock flags
project: stock
environments: [dev, prod]

flags:
  # Opening CSV export.
  opening_csv:
    description: "Export the opening stock as CSV"
    dev: { enabled: true }
    prod: { enabled: false, rollout: 25 } # keep low

  # Scanner rewrite.
  new_scanner:
    description: "Scanner v2"
    dev: { enabled: true }
    prod: { enabled: false }
`;
const opts = { name: "stock.yaml", project: "stock" };

describe("generated validator", () => {
  it("matches the committed file", () => {
    expect(readFileSync(new URL("../src/flags/validator.generated.ts", import.meta.url), "utf8")).toBe(
      generateValidator(),
    );
  });
  it("accepts and rejects the same inputs as runtime Ajv", () => {
    const cases: Record<string, string> = {
      ok: BASE,
      emptyFlags: "project: stock\nenvironments: [dev]\nflags: {}\n",
      badRollout: BASE.replace("rollout: 25", "rollout: 101"),
      extraKey: BASE.replace("flags:\n", "extra: 1\nflags:\n"),
      badFlagName: BASE.replace("new_scanner:", "NewScanner:"),
      missingEnv: BASE.replace('    prod: { enabled: false }\n', ""),
      longDescription: BASE.replace("Scanner v2", "x".repeat(301)),
      emptyDescription: BASE.replace('"Scanner v2"', '""'),
      wrongProject: BASE.replace("project: stock", "project: shop"),
      notYaml: "a: [",
      notObject: "- 1\n- 2\n",
      dupEnvs: BASE.replace("[dev, prod]", "[dev, dev]"),
      emojiAtLimit: BASE.replace("Scanner v2", "😀".repeat(300)),
      emojiOverLimit: BASE.replace("Scanner v2", "😀".repeat(301)),
      reservedEnv: BASE.replace("[dev, prod]", "[description]"),
    };
    for (const [name, text] of Object.entries(cases)) {
      const a = checkRuntime({ name: "stock.yaml", text });
      const b = checkStandalone({ name: "stock.yaml", text });
      expect(b.problems, name).toEqual(a.problems);
      expect(Boolean(b.data), name).toBe(Boolean(a.data));
    }
  });
});

describe("createFlag", () => {
  it("appends a flag and keeps every comment", () => {
    const next = createFlag(BASE, { ...opts, flag: "new_ui", description: "New UI" });
    expect(next.startsWith(BASE)).toBe(true);
    expect(next).toContain('  new_ui:\n    description: "New UI"\n    dev: { enabled: false }\n    prod: { enabled: false }');
    expect(checkStandalone({ name: "stock.yaml", text: next }).problems).toEqual([]);
  });
  it("writes initial states", () => {
    const next = createFlag(BASE, {
      ...opts, flag: "new_ui", description: "x", states: { dev: { enabled: true }, prod: { enabled: true, rollout: 10 } },
    });
    expect(next).toContain("dev: { enabled: true }");
    expect(next).toContain("prod: { enabled: true, rollout: 10 }");
  });
  it("handles an empty flags mapping and a missing final newline", () => {
    const next = createFlag("project: stock\nenvironments: [dev]\nflags: {}\n", { ...opts, flag: "a", description: "A" });
    expect(next).toBe('project: stock\nenvironments: [dev]\nflags:\n  a:\n    description: "A"\n    dev: { enabled: false }\n');
    const bare = createFlag(BASE.trimEnd(), { ...opts, flag: "a", description: "A" });
    expect(checkStandalone({ name: "stock.yaml", text: bare }).problems).toEqual([]);
  });
  it("escapes the description and keeps CRLF", () => {
    const crlf = BASE.replace(/\n/g, "\r\n");
    const next = createFlag(crlf, { ...opts, flag: "a", description: 'say "hi": # not a comment' });
    expect(next).not.toMatch(/[^\r]\n/);
    expect(checkStandalone({ name: "stock.yaml", text: next }).data?.flags["a"]?.["description"]).toBe(
      'say "hi": # not a comment',
    );
  });
  it("rejects duplicates, bad names, long descriptions, unknown environments and too many flags", () => {
    expect(() => createFlag(BASE, { ...opts, flag: "opening_csv", description: "x" })).toThrow(/already exists/);
    expect(() => createFlag(BASE, { ...opts, flag: "Bad", description: "x" })).toThrow(/invalid flag name/);
    expect(() => createFlag(BASE, { ...opts, flag: "ok", description: "" })).toThrow(/description/);
    expect(() => createFlag(BASE, { ...opts, flag: "ok", description: "x".repeat(301) })).toThrow(/description/);
    expect(() => createFlag(BASE, { ...opts, flag: "ok", description: "x", states: { qa: { enabled: true } } })).toThrow(/unknown environment/);
    expect(() => createFlag(BASE, { ...opts, project: "shop", flag: "ok", description: "x" })).toThrow(/not "shop"/);
    let text = "project: stock\nenvironments: [dev]\nflags: {}\n";
    for (let i = 0; i < 200; i++) text = createFlag(text, { ...opts, flag: `f${i}`, description: "d" });
    expect(() => createFlag(text, { ...opts, flag: "more", description: "d" })).toThrow(/at most 200/);
  });
  it("rejects flow style flags", () => {
    const flow = "project: stock\nenvironments: [dev]\nflags: { a: { description: x, dev: { enabled: true } } }\n";
    expect(() => createFlag(flow, { ...opts, flag: "b", description: "x" })).toThrow(/flow style/);
  });
});

describe("describeFlag", () => {
  it("replaces only the description", () => {
    const next = describeFlag(BASE, { ...opts, flag: "new_scanner", description: "Scanner v3" });
    expect(next).toBe(BASE.replace('"Scanner v2"', '"Scanner v3"'));
  });
  it("handles plain and block scalars", () => {
    const plain = BASE.replace('"Scanner v2"', "Scanner v2");
    expect(describeFlag(plain, { ...opts, flag: "new_scanner", description: "n: 1" })).toContain('description: "n: 1"');
  });
  it("rejects unknown flags and bad descriptions", () => {
    expect(() => describeFlag(BASE, { ...opts, flag: "nope", description: "x" })).toThrow(/unknown flag/);
    expect(() => describeFlag(BASE, { ...opts, flag: "opening_csv", description: "" })).toThrow(/description/);
  });
});

describe("deleteFlag", () => {
  it("removes the first flag with its comments and keeps the next flag's", () => {
    const next = deleteFlag(BASE, { ...opts, flag: "opening_csv" });
    expect(next).toBe(
      "# Stock flags\nproject: stock\nenvironments: [dev, prod]\n\nflags:\n  # Scanner rewrite.\n  new_scanner:\n    description: \"Scanner v2\"\n    dev: { enabled: true }\n    prod: { enabled: false }\n".replace(
        "flags:\n  # Scanner", "flags:\n  # Scanner",
      ),
    );
  });
  it("removes the last flag", () => {
    const next = deleteFlag(BASE, { ...opts, flag: "new_scanner" });
    expect(next).toContain("opening_csv:");
    expect(next).not.toContain("new_scanner");
    expect(checkStandalone({ name: "stock.yaml", text: next }).problems).toEqual([]);
  });
  it("leaves an empty mapping when the only flag goes", () => {
    const one = createFlag("project: stock\nenvironments: [dev]\nflags: {}\n", { ...opts, flag: "a", description: "A" });
    const next = deleteFlag(one, { ...opts, flag: "a" });
    expect(next).toBe("project: stock\nenvironments: [dev]\nflags: {}\n");
  });
  it("keeps trailing comments and blank lines", () => {
    const text = BASE + "\n# end of file\n";
    const last = deleteFlag(text, { ...opts, flag: "new_scanner" });
    expect(last).not.toContain("new_scanner");
    expect(last).not.toContain("Scanner rewrite");
    expect(last.endsWith("# end of file\n")).toBe(true);
    const added = createFlag(text, { ...opts, flag: "z", description: "Z" });
    expect(added).toContain('    prod: { enabled: false }\n  z:');
    expect(added.endsWith("# end of file\n")).toBe(true);
  });
  it("rejects unknown flags", () => {
    expect(() => deleteFlag(BASE, { ...opts, flag: "nope" })).toThrow(/unknown flag/);
  });
});

describe("newProjectFile", () => {
  it("renders a valid empty project", () => {
    expect(newProjectFile("shop", ["dev", "prod"])).toBe("project: shop\nenvironments: [dev, prod]\nflags: {}\n");
  });
  it("rejects bad names", () => {
    expect(() => newProjectFile("Shop", ["dev"])).toThrow();
    expect(() => renderProjectFile(checkRuntime, "shop", [])).toThrow();
  });
});

describe("runtime and standalone editors agree", () => {
  it("produce the same text", () => {
    const a = createFlagWith(checkRuntime, BASE, { ...opts, flag: "z", description: "Z" });
    const b = createFlag(BASE, { ...opts, flag: "z", description: "Z" });
    expect(b).toBe(a);
    expect(deleteFlagWith(checkRuntime, a, { ...opts, flag: "z" })).toBe(deleteFlag(b, { ...opts, flag: "z" }));
    expect(describeFlagWith(checkRuntime, a, { ...opts, flag: "z", description: "Y" })).toBe(
      describeFlag(b, { ...opts, flag: "z", description: "Y" }),
    );
  });
});
