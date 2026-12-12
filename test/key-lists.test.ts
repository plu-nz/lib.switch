/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import vectors from "./vectors.json" with { type: "json" };
import { CompileError, buildSnapshot, compileFiles, serializeSnapshot } from "../src/compiler/compile.js";
import { generateToken } from "../src/compiler/token.js";
import { SNAPSHOT_SCHEMA_VERSION, type Snapshot } from "../src/contract.js";
import { etagFor, evaluate, isEnabled } from "../src/rollout.js";
import { buildRules, normalizeState, parseRules, serializeRules } from "../src/rules.js";
import { createSwitchApp, parseSnapshot } from "../src/server/index.js";

const REV = "0123456789abcdef0123456789abcdef01234567";

function problemsOf(state: string): string[] {
  const text = `project: stock\nenvironments: [dev]\nflags:\n  a_flag:\n    description: x\n    dev: ${state}\n`;
  try {
    compileFiles([{ name: "stock.yaml", text }], REV);
  } catch (error) {
    if (error instanceof CompileError) return error.problems;
    throw error;
  }
  return [];
}

describe("evaluation vectors with key lists", () => {
  for (const v of vectors.lists) {
    it(v.note, async () => {
      expect(await isEnabled(v.flag, v.state, v.key ?? undefined)).toBe(v.enabled);
    });
  }
});

describe("key lists in a flags file", () => {
  it("accepts allow and deny, empty lists, and the documented key shapes", () => {
    expect(problemsOf("{ enabled: true, allow: [a, 'user-1', 'a.b_c~!'], deny: [b] }")).toEqual([]);
    expect(problemsOf("{ enabled: true, allow: [], deny: [] }")).toEqual([]);
  });
  it("rejects duplicates, more than 500 keys, a key in both lists, an `@`, and a bad key", () => {
    expect(problemsOf("{ enabled: true, allow: [a, a] }").join()).toMatch(/unique|duplicate/i);
    const many = Array.from({ length: 501 }, (_, i) => `k${i}`).join(", ");
    expect(problemsOf(`{ enabled: true, deny: [${many}] }`).join()).toMatch(/more than 500|fewer than 501|NOT have more/i);
    expect(problemsOf(`{ enabled: true, deny: [${Array.from({ length: 500 }, (_, i) => `k${i}`).join(", ")}] }`)).toEqual([]);
    expect(problemsOf("{ enabled: true, allow: [a, b], deny: [b] }").join()).toContain("a key is in both allow and deny");
    expect(problemsOf("{ enabled: true, allow: ['ana@example.com'] }")).not.toEqual([]);
    expect(problemsOf("{ enabled: true, allow: ['has space'] }")).not.toEqual([]);
    expect(problemsOf("{ enabled: true, allow: [''] }")).not.toEqual([]);
    expect(problemsOf(`{ enabled: true, allow: ['${"k".repeat(129)}'] }`)).not.toEqual([]);
    expect(problemsOf("{ enabled: true, allow: [123] }")).not.toEqual([]);
    expect(problemsOf("{ enabled: true, allow: a }")).not.toEqual([]);
  });
});

describe("snapshot version 2", () => {
  const files = [
    {
      name: "stock.yaml",
      text: `project: stock\nenvironments: [dev, prod]\nflags:\n  a_flag:\n    description: x\n    dev: { enabled: true, rollout: 10, allow: [zed, amy], deny: [bob] }\n    prod: { enabled: true, allow: [] }\n`,
    },
  ];
  it("is written as version 2 with sorted lists only when non-empty", () => {
    const snapshot = compileFiles(files, REV);
    expect(SNAPSHOT_SCHEMA_VERSION).toBe(2);
    expect(snapshot.schemaVersion).toBe(2);
    expect(snapshot.projects["stock"]?.environments["dev"]?.["a_flag"]).toEqual({ enabled: true, rollout: 10, allow: ["amy", "zed"], deny: ["bob"] });
    expect(serializeSnapshot(snapshot)).toContain('"prod":{"a_flag":{"enabled":true,"rollout":100}}');
  });
  it("parseSnapshot accepts versions 1 and 2 and checks the lists", () => {
    const v1 = { schemaVersion: 1, revision: REV, projects: { stock: { environments: { dev: { f: { enabled: true, rollout: 100 } } } } } };
    expect(parseSnapshot(v1)).toBe(v1);
    expect(parseSnapshot({ ...v1, schemaVersion: 2 }).schemaVersion).toBe(2);
    expect(() => parseSnapshot({ ...v1, schemaVersion: 3 })).toThrow(/schemaVersion/);
    const withState = (state: unknown) => ({ ...v1, schemaVersion: 2, projects: { stock: { environments: { dev: { f: state } } } } });
    expect(() => parseSnapshot(withState({ enabled: true, rollout: 100, allow: ["a"], deny: ["b"] }))).not.toThrow();
    for (const bad of [{ allow: "a" }, { allow: ["a", "a"] }, { allow: ["a"], deny: ["a"] }, { deny: ["x@y"] }, { allow: [1] }, { deny: Array.from({ length: 501 }, (_, i) => `k${i}`) }]) {
      expect(() => parseSnapshot(withState({ enabled: true, rollout: 100, ...bad }))).toThrow(/invalid snapshot/);
    }
  });
});

describe("/v1/flags without lists is byte-identical to 0.3", () => {
  const states = { opening_csv: { enabled: true, rollout: 100 }, new_scanner: { enabled: false, rollout: 100 } };
  const make = (schemaVersion: 1 | 2): Snapshot => ({ schemaVersion, revision: REV, projects: { stock: { environments: { dev: states } } } });
  it("serves the 0.3 body and ETag for version 1 and for version 2 snapshots", async () => {
    const t = await generateToken("stock", "dev");
    for (const version of [1, 2] as const) {
      const app = createSwitchApp(make(version), { secret: (name) => (name === t.secretName ? t.hash : undefined) });
      const res = await app.request("https://switch.example/v1/flags", { headers: { Authorization: `Bearer ${t.token}`, "X-Switch-Key": "a" } });
      expect(await res.text()).toBe(vectors.etag.body);
      expect(res.headers.get("ETag")).toBe(vectors.etag.etag);
    }
  });
  it("compiling a file without lists writes the same states as 0.3", () => {
    const snapshot = compileFiles(
      [{ name: "stock.yaml", text: "project: stock\nenvironments: [dev]\nflags:\n  f:\n    description: x\n    dev: { enabled: true }\n" }],
      REV,
    );
    expect(JSON.stringify(snapshot.projects)).toBe('{"stock":{"environments":{"dev":{"f":{"enabled":true,"rollout":100}}}}}');
  });
  it("evaluate applies the lists", async () => {
    const flags = { f: { enabled: true, rollout: 0, allow: ["a"] }, g: { enabled: true, rollout: 100, deny: ["a"] } };
    expect(await evaluate(flags, "a")).toEqual({ f: true, g: false });
    expect(await evaluate(flags)).toEqual({ f: false, g: true });
  });
});

describe("rules document", () => {
  const snapshot = buildSnapshot(
    [
      {
        project: "stock",
        environments: ["dev"],
        flags: {
          opening_csv: { description: "gone", dev: { enabled: true } },
          new_scanner: { description: "gone", dev: { enabled: true, rollout: 50, deny: ["b"], allow: ["a"] } },
        },
      },
    ],
    REV,
  );
  it("matches the shared vector byte for byte", async () => {
    const text = serializeRules(buildRules(snapshot, "stock", "dev"));
    expect(text).toBe(vectors.rules.text);
    expect(await etagFor(text)).toBe(vectors.rules.etag);
    expect(text).not.toContain("description");
  });
  it("validates against schema/rules.schema.json and parseRules, and rejects what they reject", () => {
    const schema = JSON.parse(readFileSync(new URL("../schema/rules.schema.json", import.meta.url), "utf8")) as object;
    const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);
    const good = JSON.parse(vectors.rules.text) as Record<string, unknown>;
    expect(validate(good)).toBe(true);
    expect(parseRules(good)).toBe(good);
    const bad: Record<string, unknown>[] = [
      { ...good, schemaVersion: 2 },
      { ...good, revision: "abc" },
      { ...good, flags: { Bad: { enabled: true, rollout: 1 } } },
      { ...good, flags: { f: { enabled: true, rollout: 101 } } },
      { ...good, flags: { f: { enabled: true, rollout: 1, allow: ["a@b"] } } },
    ];
    expect(validate({ ...good, extra: 1 })).toBe(false);
    for (const doc of bad) {
      expect(validate(doc), JSON.stringify(doc)).toBe(false);
      expect(() => parseRules(doc), JSON.stringify(doc)).toThrow(/invalid rules/);
    }
  });
  it("normalizeState drops empty lists and sorts the others", () => {
    expect(normalizeState({ enabled: true, rollout: 5, allow: [], deny: ["b", "a"] })).toEqual({ enabled: true, rollout: 5, deny: ["a", "b"] });
  });
});
