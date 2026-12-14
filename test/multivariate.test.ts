/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import vectors from "./vectors.json" with { type: "json" };
import { CompileError, buildSnapshot, checkFiles, compileFiles, serializeSnapshot } from "../src/compiler/compile.js";
import type { MultivariateState, Snapshot } from "../src/contract.js";
import { evaluate, serializeBody, variantName, variantNameSync, variantValue, variantValueSync } from "../src/rollout.js";
import { buildRules, parseRules, serializeRules } from "../src/rules.js";
import { createSwitchApp, parseSnapshot } from "../src/server/index.js";

const REV = "0123456789abcdef0123456789abcdef01234567";

function compileText(text: string): Snapshot {
  return compileFiles([{ name: "stock.yaml", text }], REV);
}
function problemsOfText(text: string): string[] {
  try {
    compileText(text);
  } catch (error) {
    if (error instanceof CompileError) return error.problems;
    throw error;
  }
  return [];
}

const HEAD = "project: stock\nenvironments: [dev, prod]\n";
/** A string flag with 2 variants; `body` replaces the states (indented four spaces). */
function stringFlag(states: string, extra = ""): string {
  return `${HEAD}flags:\n  layout:\n    description: Checkout layout.\n    type: string\n    variants: { control: v1, compact: v2 }\n    off: control\n${extra}${states}`;
}
const GOOD_STATES = "    dev: { enabled: true, serve: compact }\n    prod: { enabled: true, serve: control }\n";

describe("multivariate evaluation vectors", () => {
  for (const v of vectors.multivariate) {
    it(v.note, async () => {
      const state = v.state as MultivariateState;
      const key = (v as { key?: string }).key;
      expect(await variantName(v.flag, state, key)).toBe(v.variant);
      expect(variantNameSync(v.flag, state, key)).toBe(v.variant);
      expect(await variantValue(v.flag, state, key)).toEqual(v.value);
      expect(variantValueSync(v.flag, state, key)).toEqual(v.value);
    });
  }
  it("evaluate() mixes booleans and values, keys sorted", async () => {
    const mv = vectors.multivariateInstance;
    const result = await evaluate(mv.states as never, mv.key);
    expect(result).toEqual({ batch_size: 2.5, checkout_layout: "v2", layout_config: { a: true, b: [1, 2] }, new_scanner: true });
    expect(Object.keys(result)).toEqual(["batch_size", "checkout_layout", "layout_config", "new_scanner"]);
  });
  it("serializeBody sorts keys inside JSON values and matches the vector", () => {
    const mv = vectors.multivariateInstance;
    expect(serializeBody({ layout_config: { b: [1, 2], a: true }, new_scanner: true, checkout_layout: "v2", batch_size: 2.5 }, REV)).toBe(mv.body);
  });
});

describe("compiling multivariate flags", () => {
  it("writes snapshot version 3 with self-contained states, sorted at every level", () => {
    const snapshot = compileText(
      stringFlag(
        "    dev: { enabled: true, serve: compact }\n    prod: { enabled: true, split: { control: 50, compact: 50 }, targets: { compact: [zed, amy] } }\n",
      ),
    );
    expect(snapshot.schemaVersion).toBe(3);
    const text = serializeSnapshot(snapshot);
    expect(text).toContain(
      '"prod":{"layout":{"type":"string","variants":{"compact":"v2","control":"v1"},"off":"control","enabled":true,"split":{"compact":50,"control":50},"targets":{"compact":["amy","zed"]}}}',
    );
    expect(text).toContain('"dev":{"layout":{"type":"string","variants":{"compact":"v2","control":"v1"},"off":"control","enabled":true,"serve":"compact"}}');
  });
  it("expands segments in targets", () => {
    const text = stringFlag(
      "    dev: { enabled: true, serve: control, targets: { compact: ['@beta', carol] } }\n    prod: { enabled: false, serve: control }\n",
    ).replace("flags:", "segments:\n  beta:\n    description: Beta group\n    keys: [bob, amy]\nflags:");
    const snapshot = compileText(text);
    const dev = snapshot.projects["stock"]?.environments["dev"]?.["layout"] as MultivariateState;
    expect(dev.targets).toEqual({ compact: ["amy", "bob", "carol"] });
    expect(problemsOfText(text.replace("keys: [bob, amy]", "keys: [bob, amy, ana]").replace("carol", "ana"))).toEqual([]);
  });
  it("keeps version 2, byte for byte, when there is no multivariate flag", () => {
    const text = `${HEAD}flags:\n  a_flag:\n    description: x\n    type: boolean\n    dev: { enabled: true, rollout: 10, allow: [zed, amy] }\n    prod: { enabled: false }\n`;
    const plain = text.replace("    type: boolean\n", "");
    const snapshot = compileText(text);
    expect(snapshot.schemaVersion).toBe(2);
    expect(serializeSnapshot(snapshot)).toBe(serializeSnapshot(compileText(plain)));
    expect(serializeSnapshot(snapshot)).toBe(
      `{"schemaVersion":2,"revision":"${REV}","projects":{"stock":{"environments":{"dev":{"a_flag":{"enabled":true,"rollout":10,"allow":["amy","zed"]}},"prod":{"a_flag":{"enabled":false,"rollout":100}}}}}}`,
    );
  });
  it("accepts number and json flags, integers and decimals, objects and arrays", () => {
    const text = `${HEAD}flags:
  batch:
    description: Batch size.
    type: number
    variants: { small: 10, big: 2.5 }
    off: small
    dev: { enabled: true, serve: big }
    prod: { enabled: false }
  cfg:
    description: Config.
    type: json
    variants: { basic: { b: [1, 2], a: true }, full: [{ x: 1 }, y] }
    off: basic
    dev: { enabled: true, split: { basic: 70, full: 30 } }
    prod: { enabled: true, serve: full }
`;
    // a disabled state without serve or split is valid
    const snapshot = compileText(text);
    const dev = snapshot.projects["stock"]?.environments["dev"] as Record<string, MultivariateState>;
    expect(dev["cfg"]?.variants).toEqual({ basic: { a: true, b: [1, 2] }, full: [{ x: 1 }, "y"] });
    expect(JSON.stringify(dev["cfg"]?.variants)).toBe('{"basic":{"a":true,"b":[1,2]},"full":[{"x":1},"y"]}');
  });
});

describe("errors in multivariate flags", () => {
  const has = (problems: string[], text: string) => expect(problems.join("\n")).toContain(text);

  it("a value of the wrong type", () => {
    has(problemsOfText(stringFlag(GOOD_STATES).replace("compact: v2", "compact: 5")), 'variant "compact" must be a string');
    has(problemsOfText(stringFlag(GOOD_STATES).replace("type: string", "type: number")), 'variant "control" must be a number');
    has(problemsOfText(stringFlag(GOOD_STATES).replace("type: string", "type: json")), 'variant "control" must be a JSON object or array');
  });
  it("too few or too many variants", () => {
    has(problemsOfText(stringFlag(GOOD_STATES).replace("{ control: v1, compact: v2 }", "{ control: v1 }")), "variants");
    const many = Array.from({ length: 21 }, (_, i) => `v${i}: x`).join(", ");
    has(problemsOfText(stringFlag(GOOD_STATES).replace("{ control: v1, compact: v2 }", `{ ${many} }`)), "variants");
    const twenty = Array.from({ length: 20 }, (_, i) => `v${i}: x`).join(", ");
    expect(problemsOfText(stringFlag(GOOD_STATES.replaceAll("compact", "v1").replaceAll("control", "v0")).replace("{ control: v1, compact: v2 }", `{ ${twenty} }`).replace("off: control", "off: v0"))).toEqual([]);
  });
  it("a bad variant name", () => {
    has(problemsOfText(stringFlag(GOOD_STATES).replace("compact: v2", "Compact: v2")), "variants");
  });
  it("an oversized string, JSON value and project total", () => {
    has(problemsOfText(stringFlag(GOOD_STATES).replace("compact: v2", `compact: '${"x".repeat(1001)}'`)), "longer than 1000 characters");
    expect(problemsOfText(stringFlag(GOOD_STATES).replace("compact: v2", `compact: '${"x".repeat(1000)}'`))).toEqual([]);
    const big = `[${Array.from({ length: 1400 }, () => "100").join(",")}]`;
    const json = (value: string) =>
      `${HEAD}flags:\n  cfg:\n    description: c\n    type: json\n    variants: { a: ${value}, b: [1] }\n    off: a\n    dev: { enabled: false }\n    prod: { enabled: false }\n`;
    has(problemsOfText(json(big)), "larger than 4096 bytes");
    // 20 variants of 1,000 characters make 20 KB; 13 flags of that stay under 256 KB, 14 flags of 20 KB do not exceed it either, so use JSON of 4,000 bytes
    const near = `[${Array.from({ length: 800 }, () => "1000").join(",")}]`;
    expect(problemsOfText(json(near))).toEqual([]);
    const flags = Array.from({ length: 14 }, (_, i) => {
      const variants = Array.from({ length: 20 }, (_, v) => `v${v}: ${near}`).join(", ");
      return `  f${i}:\n    description: c\n    type: json\n    variants: { ${variants} }\n    off: v0\n    dev: { enabled: false }\n    prod: { enabled: false }\n`;
    }).join("");
    has(problemsOfText(`${HEAD}flags:\n${flags}`), "byte limit of a project file");
  });
  it("a non-finite number", () => {
    const num = (v: string) => stringFlag(GOOD_STATES).replace("type: string", "type: number").replace("{ control: v1, compact: v2 }", `{ control: ${v}, compact: 2 }`);
    has(problemsOfText(num(".inf")), "finite number");
    has(problemsOfText(num(".nan")), "finite number");
    expect(problemsOfText(num("-1.5e3"))).toEqual([]);
  });
  it("an unknown off, serve or split variant", () => {
    has(problemsOfText(stringFlag(GOOD_STATES).replace("off: control", "off: nope")), 'off "nope" is not a variant');
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "serve: nope"))), '/flags/layout/dev: serve "nope" is not a variant');
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "split: { nope: 100 }"))), 'split names "nope"');
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "serve: control, targets: { nope: [a] }"))), 'targets names "nope"');
  });
  it("a missing off", () => {
    has(problemsOfText(stringFlag(GOOD_STATES).replace("    off: control\n", "")), "off is required");
  });
  it("weights that do not sum to 100", () => {
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "split: { compact: 60, control: 30 }"))), "split weights must sum to 100 (found 90)");
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "split: { compact: 101 }"))), "<= 100");
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "split: { compact: 50.5, control: 49.5 }"))), "must be integer");
    expect(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "split: { compact: 100 }")))).toEqual([]);
  });
  it("an enabled state without serve or split, and one with both", () => {
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "targets: { compact: [a] }"))), "an enabled state needs serve or split");
    expect(problemsOfText(stringFlag(GOOD_STATES.replace("{ enabled: true, serve: compact }", "{ enabled: false }")))).toEqual([]);
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "serve: compact, split: { compact: 100 }"))), "both serve and split");
  });
  it("a key in two targets, naming both variants", () => {
    const states = GOOD_STATES.replace("serve: compact", "serve: control, targets: { compact: [a, b], control: [b] }");
    has(problemsOfText(stringFlag(states)), 'a key is targeted at both "compact" and "control"');
    const viaSegment = stringFlag(GOOD_STATES.replace("serve: compact", "serve: control, targets: { compact: ['@s'], control: [x] }")).replace(
      "flags:",
      "segments:\n  s:\n    description: S\n    keys: [x]\nflags:",
    );
    has(problemsOfText(viaSegment), "a key is targeted at both");
  });
  it("more than 500 target keys, and an unknown segment", () => {
    const keys = (n: number, p: string) => Array.from({ length: n }, (_, i) => `${p}${i}`).join(", ");
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", `serve: control, targets: { compact: [${keys(300, "a")}], control: [${keys(201, "b")}] }`))), "targets hold more than 500 keys");
    expect(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", `serve: control, targets: { compact: [${keys(300, "a")}], control: [${keys(200, "b")}] }`)))).toEqual([]);
    has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", "serve: control, targets: { compact: ['@nope'] }"))), 'unknown segment "@nope"');
  });
  it("boolean fields on a multivariate state", () => {
    for (const field of ["rollout: 50", "allow: [a]", "deny: [a]"]) {
      has(problemsOfText(stringFlag(GOOD_STATES.replace("serve: compact", `serve: compact, ${field}`))), `a multivariate state cannot have ${field.split(":")[0]}`);
    }
  });
  it("multivariate fields on a boolean flag", () => {
    const boolean = (extraFlag: string, state: string) =>
      `${HEAD}flags:\n  a_flag:\n    description: x\n${extraFlag}    dev: ${state}\n    prod: { enabled: true }\n`;
    has(problemsOfText(boolean("    variants: { a: x, b: y }\n", "{ enabled: true }")), '"variants" is allowed only on string, number and json flags');
    has(problemsOfText(boolean("    off: a\n", "{ enabled: true }")), '"off" is allowed only');
    has(problemsOfText(boolean("", "{ enabled: true, serve: a }")), '"serve" is allowed only');
    has(problemsOfText(boolean("    type: boolean\n", "{ enabled: true, split: { a: 100 } }")), '"split" is allowed only');
    has(problemsOfText(boolean("", "{ enabled: true, targets: { a: [k] } }")), '"targets" is allowed only');
  });
  it("an unknown type", () => {
    expect(problemsOfText(stringFlag(GOOD_STATES).replace("type: string", "type: boolo"))).not.toEqual([]);
  });
  it("is reported once per flag and once per environment", () => {
    const problems = problemsOfText(stringFlag(GOOD_STATES.replaceAll("serve: compact", "serve: nope").replaceAll("serve: control", "serve: nope")).replace("compact: v2", "compact: 5"));
    expect(problems.filter((p) => p.includes('variant "compact"')).length).toBe(1);
    expect(problems.filter((p) => p.includes('serve "nope"')).length).toBe(2);
  });
  it("reports file checks the same way as boolean flags", () => {
    const result = checkFiles([{ name: "stock.yaml", text: stringFlag(GOOD_STATES.replace("serve: compact", "serve: nope")) }]);
    expect(result.problems[0]).toMatch(/^stock\.yaml: \/flags\/layout\/dev: serve "nope"/);
  });
});

describe("multivariate rules documents", () => {
  const rulesSchema = JSON.parse(readFileSync(new URL("../schema/rules.schema.json", import.meta.url), "utf8")) as object;
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(rulesSchema);
  const good = JSON.parse(vectors.multivariateInstance.rules.text) as Record<string, unknown>;

  it("buildRules puts multivariate flags after flags, and leaves the member out when there are none", () => {
    const snapshot: Snapshot = {
      schemaVersion: 3,
      revision: REV,
      projects: { stock: { environments: { dev: vectors.multivariateInstance.states as never } } },
    };
    expect(serializeRules(buildRules(snapshot, "stock", "dev"))).toBe(vectors.multivariateInstance.rules.text);
    const plain = buildRules({ schemaVersion: 2, revision: REV, projects: { stock: { environments: { dev: { f: { enabled: true, rollout: 100 } } } } } }, "stock", "dev");
    expect(Object.keys(plain)).toEqual(["schemaVersion", "revision", "project", "environment", "flags"]);
  });
  it("validates against the schema and parseRules, and both reject the same mistakes", () => {
    expect(validate(good)).toBe(true);
    expect(parseRules(good)).toBe(good);
    const mv = (patch: Record<string, unknown>, name = "checkout_layout") => ({
      ...good,
      multivariate: { ...(good["multivariate"] as object), [name]: { ...(vectors.multivariateInstance.states.checkout_layout as object), ...patch } },
    });
    const bad: Record<string, unknown>[] = [
      mv({ type: "boolean" }),
      mv({ off: "nope" }),
      mv({ off: undefined }),
      mv({ variants: { only: "x" }, off: "only", split: undefined, serve: "only", targets: undefined }),
      mv({ split: { compact: 50, control: 40 } }),
      mv({ split: { compact: 50, control: 50 }, serve: "control" }),
      mv({ enabled: true, split: undefined, targets: undefined, serve: undefined }),
      mv({ targets: { compact: ["a"], control: ["a"] } }),
      mv({ rollout: 100 }),
      mv({ variants: { compact: 1, control: 2 } }),
      mv({}, "Bad"),
    ];
    for (const doc of bad) {
      expect(parseRules(JSON.parse(JSON.stringify(good))), "control").toBeTruthy();
      expect(() => parseRules(JSON.parse(JSON.stringify(doc))), JSON.stringify(doc)).toThrow(/invalid rules/);
    }
    // The schema rejects the structural ones (it cannot see sums, overlaps or names across members).
    for (const doc of [bad[0], bad[2], bad[3], bad[8], bad[10]]) expect(validate(JSON.parse(JSON.stringify(doc))), JSON.stringify(doc)).toBe(false);
  });
  it("a name in both flags and multivariate is refused", () => {
    const doc = { ...good, flags: { ...(good["flags"] as object), checkout_layout: { enabled: true, rollout: 100 } } };
    expect(() => parseRules(doc)).toThrow(/both flags and multivariate/);
  });
  it("a document without the member is still valid, and readers keep ignoring unknown top-level members", () => {
    const plain = JSON.parse(vectors.rules.text) as Record<string, unknown>;
    expect(validate(plain)).toBe(true);
    expect(parseRules({ ...plain, future_member: { a: 1 } })).toBeTruthy();
  });
});

describe("snapshots with multivariate states", () => {
  const states = vectors.multivariateInstance.states;
  const snapshot = (schemaVersion: number, env: object): unknown => ({
    schemaVersion,
    revision: REV,
    projects: { stock: { environments: { dev: env } } },
  });
  it("parseSnapshot accepts versions 1, 2 and 3 and rejects 4", () => {
    for (const v of [1, 2, 3]) expect(() => parseSnapshot(snapshot(v, { f: { enabled: true, rollout: 100 } }))).not.toThrow();
    expect(() => parseSnapshot(snapshot(4, {}))).toThrow(/schemaVersion/);
    expect(() => parseSnapshot(snapshot(3, states))).not.toThrow();
  });
  it("rejects a malformed multivariate state", () => {
    expect(() => parseSnapshot(snapshot(3, { f: { ...states.checkout_layout, off: "nope" } }))).toThrow(/invalid snapshot/);
    expect(() => parseSnapshot(snapshot(3, { f: { ...states.checkout_layout, rollout: 5 } }))).toThrow(/cannot have rollout/);
    expect(() => createSwitchApp(snapshot(3, { f: { ...states.checkout_layout, split: { compact: 10, control: 10 } } }), { secret: () => undefined })).toThrow(/split weights/);
  });
  it("buildSnapshot of a plain instance stays at version 2", () => {
    expect(buildSnapshot([], REV).schemaVersion).toBe(2);
  });
});
