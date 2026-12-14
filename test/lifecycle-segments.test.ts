/// <reference types="node" />
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CompileError, compileFiles, serializeSnapshot } from "../src/compiler/compile.js";
import { parseConfigText } from "../src/compiler/config.js";
import { run, type CliIo } from "../src/compiler/run.js";
import { setFlag } from "../src/compiler/set.js";
import { RESERVED_ENVIRONMENTS } from "../src/contract.js";
import { generateToken } from "../src/compiler/token.js";
import { isRealDate } from "../src/flags/lifecycle.js";
import { buildRules, serializeRules } from "../src/rules.js";
import { createSwitchApp } from "../src/server/index.js";
import { parseFlagsText as parseStandalone } from "../src/flags/standalone.js";

const REV = "0123456789abcdef0123456789abcdef01234567";

function problemsOf(text: string): string[] {
  try {
    compileFiles([{ name: "pallet.yaml", text }], REV);
  } catch (error) {
    if (error instanceof CompileError) return error.problems;
    throw error;
  }
  return [];
}

const file = (body: string, head = "environments: [dev, prod]\n"): string => `project: pallet\n${head}${body}`;

describe("a 0.7 file is unchanged by 0.8", () => {
  const text = `project: pallet
environments: [dev, prod]
flags:
  beta_search:
    description: New search.
    dev: { enabled: true }
    prod: { enabled: true, rollout: 25, allow: [k_aa01, k_9f2a], deny: [k_77c1] }
  old_flow:
    description: Old flow.
    dev: { enabled: false }
    prod: { enabled: true, rollout: 100 }
`;
  // Produced by the 0.7.0 compiler (dist of the release) from the same file.
  const SNAPSHOT =
    '{"schemaVersion":2,"revision":"0123456789abcdef0123456789abcdef01234567","projects":{"pallet":{"environments":{"dev":{"beta_search":{"enabled":true,"rollout":100},"old_flow":{"enabled":false,"rollout":100}},"prod":{"beta_search":{"enabled":true,"rollout":25,"allow":["k_9f2a","k_aa01"],"deny":["k_77c1"]},"old_flow":{"enabled":true,"rollout":100}}}}}}';
  const RULES =
    '{"schemaVersion":1,"revision":"0123456789abcdef0123456789abcdef01234567","project":"pallet","environment":"prod","flags":{"beta_search":{"enabled":true,"rollout":25,"allow":["k_9f2a","k_aa01"],"deny":["k_77c1"]},"old_flow":{"enabled":true,"rollout":100}}}';
  it("compiles to the byte-identical snapshot and rules document", () => {
    const snapshot = compileFiles([{ name: "pallet.yaml", text }], REV);
    expect(serializeSnapshot(snapshot)).toBe(SNAPSHOT);
    expect(serializeRules(buildRules(snapshot, "pallet", "prod"))).toBe(RULES);
  });
  it("answers the same /v1/flags body", async () => {
    const snapshot = compileFiles([{ name: "pallet.yaml", text }], REV);
    const t = await generateToken("pallet", "prod");
    const app = createSwitchApp(snapshot, { secret: (name) => (name === t.secretName ? t.hash : undefined) });
    const res = await app.request("https://switch.example/v1/flags", { headers: { Authorization: `Bearer ${t.token}`, "X-Switch-Key": "k_aa01" } });
    expect(await res.text()).toBe(`{"flags":{"beta_search":true,"old_flow":true},"revision":"${REV}"}`);
  });
  it("lifecycle fields never reach the snapshot", () => {
    const withFields = text.replace("    description: Old flow.\n", "    description: Old flow.\n    lifetime: temporary\n    expires: 2027-02-28\n");
    expect(serializeSnapshot(compileFiles([{ name: "pallet.yaml", text: withFields }], REV))).toBe(SNAPSHOT);
  });
});

describe("lifecycle fields", () => {
  const flag = (extra: string): string =>
    file(`flags:\n  f:\n    description: x\n${extra}    dev: { enabled: true }\n    prod: { enabled: false }\n`);
  it("accepts temporary with a plain or quoted date, permanent, and none", () => {
    expect(problemsOf(flag("    lifetime: temporary\n    expires: 2027-02-28\n"))).toEqual([]);
    expect(problemsOf(flag('    lifetime: temporary\n    expires: "2027-02-28"\n'))).toEqual([]);
    expect(problemsOf(flag("    lifetime: temporary\n"))).toEqual([]);
    expect(problemsOf(flag("    lifetime: permanent\n"))).toEqual([]);
    expect(problemsOf(flag(""))).toEqual([]);
  });
  it("rejects expires without temporary", () => {
    expect(problemsOf(flag("    expires: 2027-02-28\n")).join()).toContain("expires is allowed only with lifetime: temporary");
    expect(problemsOf(flag("    lifetime: permanent\n    expires: 2027-02-28\n")).join()).toContain("expires is allowed only with lifetime: temporary");
  });
  it("rejects an impossible or malformed date", () => {
    expect(problemsOf(flag("    lifetime: temporary\n    expires: 2027-02-30\n")).join()).toContain("not a real date");
    expect(problemsOf(flag("    lifetime: temporary\n    expires: 2027-13-01\n")).join()).toContain("not a real date");
    expect(problemsOf(flag("    lifetime: temporary\n    expires: 27-02-28\n"))).not.toEqual([]);
    expect(problemsOf(flag("    lifetime: temporary\n    expires: 20270228\n"))).not.toEqual([]);
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2027-02-29")).toBe(false);
  });
  it("rejects an unknown lifetime", () => {
    expect(problemsOf(flag("    lifetime: forever\n"))).not.toEqual([]);
  });
});

describe("reserved names", () => {
  it("keeps the schemas in step with RESERVED_ENVIRONMENTS", () => {
    const flags = JSON.parse(readFileSync(new URL("../schema/flags.schema.json", import.meta.url), "utf8"));
    const config = JSON.parse(readFileSync(new URL("../schema/config.schema.json", import.meta.url), "utf8"));
    expect(flags.properties.environments.items.not.enum).toEqual([...RESERVED_ENVIRONMENTS]);
    expect(config.properties.environments.propertyNames.not.enum).toEqual([...RESERVED_ENVIRONMENTS]);
    const pattern = Object.keys(flags.$defs.flag.patternProperties)[0] as string;
    expect(pattern).toContain(RESERVED_ENVIRONMENTS.join("|"));
  });
  for (const name of ["description", "lifetime", "expires", "type", "variants", "off"]) {
    it(`rejects an environment named ${name}, naming it, in flags and in the config`, () => {
      const text = `project: pallet\nenvironments: [dev, ${name}]\nflags:\n  f:\n    description: x\n    dev: { enabled: true }\n`;
      const problems = problemsOf(text);
      expect(problems.join("\n")).toContain(`environment name "${name}" is reserved`);
      expect(problems.every((p) => !p.includes("must NOT be valid"))).toBe(true);
      const config = parseConfigText(
        `version: 1\nrepository: a/b\naddress: https://s.example\nruntime: none\nenvironments:\n  dev: { change: direct, emergency_off: false }\n  ${name}: { change: direct, emergency_off: false }\n`,
      );
      expect(config.problems.join("\n")).toContain(`environment name "${name}" is reserved`);
    });
  }
  // 0.8 reserved type, variants and off as flag keys; 0.9 accepts them (see multivariate.test.ts).
  it("type, variants and off are flag fields since 0.9, and an incomplete one names what is missing", () => {
    const text = file(`flags:\n  f:\n    description: x\n    type: string\n    dev: { enabled: true }\n    prod: { enabled: true }\n`);
    const joined = problemsOf(text).join("\n");
    expect(joined).not.toContain("reserved for a later version");
    expect(joined).toContain("/flags/f: variants must be an object");
  });
  it("reports the same problems from the generated validator", () => {
    const text = file(`flags:\n  f:\n    description: x\n    type: string\n    dev: { enabled: true }\n    prod: { enabled: true }\n`);
    expect(parseStandalone(text).problems.join()).toContain("variants must be an object");
  });
});

describe("segments", () => {
  const SEGMENTS = `segments:
  beta_testers:
    description: Pilot stores.
    keys: [k_9f2a, k_77c1]
  other:
    description: Others.
    keys: [k_77c1, k_bb02]
`;
  const withState = (state: string, segments = SEGMENTS): string =>
    file(`${segments}flags:\n  beta_search:\n    description: New search.\n    dev: { enabled: true }\n    prod: ${state}\n`);

  it("compiles to the same snapshot as the references written out by hand", () => {
    const viaSegments = withState('{ enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01, "@other"], deny: [k_dd09] }');
    const byHand = file(
      "flags:\n  beta_search:\n    description: New search.\n    dev: { enabled: true }\n    prod: { enabled: true, rollout: 0, allow: [k_9f2a, k_77c1, k_aa01, k_bb02], deny: [k_dd09] }\n",
    );
    const a = serializeSnapshot(compileFiles([{ name: "pallet.yaml", text: viaSegments }], REV));
    const b = serializeSnapshot(compileFiles([{ name: "pallet.yaml", text: byHand }], REV));
    expect(a).toBe(b);
    expect(a).toContain('"allow":["k_77c1","k_9f2a","k_aa01","k_bb02"]');
    expect(a).not.toContain("@");
    expect(a).not.toContain("segments");
  });
  it("merges a key reached twice silently", () => {
    expect(problemsOf(withState('{ enabled: true, allow: ["@beta_testers", k_9f2a, "@other"] }'))).toEqual([]);
  });
  it("rejects an unknown segment", () => {
    expect(problemsOf(withState('{ enabled: true, allow: ["@nope"] }')).join()).toContain('references unknown segment "@nope"');
    expect(problemsOf(withState('{ enabled: true, deny: ["@nope"] }')).join()).toContain('references unknown segment "@nope"');
    expect(problemsOf(withState('{ enabled: true, allow: ["@beta_testers"] }', "")).join()).toContain("unknown segment");
  });
  it("rejects a malformed reference", () => {
    expect(problemsOf(withState('{ enabled: true, allow: ["@Bad"] }')).join()).toContain("not a segment reference");
    expect(problemsOf(withState('{ enabled: true, allow: ["@"] }')).join()).toContain("not a segment reference");
  });
  it("rejects a nested reference", () => {
    const nested = `segments:\n  a:\n    description: A.\n    keys: [k1]\n  b:\n    description: B.\n    keys: ["@a", k2]\nflags:\n  f:\n    description: x\n    dev: { enabled: true, allow: ["@b"] }\n    prod: { enabled: true }\n`;
    expect(problemsOf(file(nested)).join()).toContain("a segment cannot reference another segment");
  });
  it("rejects an unquoted reference and says to quote it", () => {
    const problems = problemsOf(withState("{ enabled: true, allow: [@beta_testers] }"));
    expect(problems.join()).toContain("must be quoted");
  });
  it("rejects more than 500 keys after expansion, and accepts exactly 500", () => {
    const keys = (from: number, n: number) => Array.from({ length: n }, (_, i) => `k${from + i}`).join(", ");
    const big = (a: number, b: number): string =>
      `segments:\n  one:\n    description: One.\n    keys: [${keys(0, a)}]\n  two:\n    description: Two.\n    keys: [${keys(1000, b)}]\n`;
    expect(problemsOf(withState('{ enabled: true, allow: ["@one", "@two"] }', big(300, 201))).join()).toContain("more than 500 keys after expanding segments");
    expect(problemsOf(withState('{ enabled: true, allow: ["@one", "@two"] }', big(300, 200)))).toEqual([]);
  });
  it("rejects a key in both lists through a segment, naming the segment", () => {
    const text = withState('{ enabled: true, allow: ["@beta_testers"], deny: [k_9f2a] }');
    expect(problemsOf(text).join()).toMatch(/a key is in both allow and deny \(through segment "beta_testers"\)/);
    const both = withState('{ enabled: true, allow: ["@beta_testers"], deny: ["@other"] }');
    expect(problemsOf(both).join()).toContain('through segments "beta_testers", "other"');
    // Two disjoint segments are fine.
    expect(problemsOf(withState('{ enabled: true, allow: [k_9f2a], deny: [k_bb02] }'))).toEqual([]);
  });
  it("requires a description and keys, and checks names and keys", () => {
    expect(problemsOf(withState("{ enabled: true }", "segments:\n  a:\n    keys: [k1]\n"))).not.toEqual([]);
    expect(problemsOf(withState("{ enabled: true }", "segments:\n  a:\n    description: A.\n"))).not.toEqual([]);
    expect(problemsOf(withState("{ enabled: true }", "segments:\n  Bad:\n    description: A.\n    keys: [k1]\n"))).not.toEqual([]);
    expect(problemsOf(withState("{ enabled: true }", "segments:\n  a:\n    description: A.\n    keys: [k1, k1]\n"))).not.toEqual([]);
    expect(problemsOf(withState("{ enabled: true }", "segments:\n  a:\n    description: A.\n    keys: [ana@example.com]\n"))).not.toEqual([]);
    expect(problemsOf(withState("{ enabled: true }", "segments: {}\n"))).toEqual([]);
  });
});

// ---- switch check ----------------------------------------------------------------------------

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: (cwd: string, now?: () => Date): CliIo => ({ stdout: (t) => void out.push(t), stderr: (t) => void err.push(t), env: {}, cwd, ...(now ? { now } : {}) }),
  };
}

function instanceWith(text: string): string {
  const dir = mkdtempSync(join(tmpdir(), "switch-lifecycle-"));
  mkdirSync(join(dir, "flags"));
  writeFileSync(join(dir, "flags", "pallet.yaml"), text);
  return dir;
}

describe("switch check findings", () => {
  const text = `project: pallet
environments: [dev, prod]
segments:
  beta_testers:
    description: Pilot stores.
    keys: [k_9f2a]
  unused_one:
    description: Nobody uses it.
    keys: [k_1]
flags:
  expired_flag:
    description: Past its date.
    lifetime: temporary
    expires: 2026-12-12
    dev: { enabled: true }
    prod: { enabled: true, rollout: 50 }
  due_today:
    description: Expires today, not yet expired.
    lifetime: temporary
    expires: 2026-12-13
    dev: { enabled: true }
    prod: { enabled: true, rollout: 50 }
  finished_rollout:
    description: Fully on everywhere.
    lifetime: temporary
    dev: { enabled: true }
    prod: { enabled: true, rollout: 100 }
  dead_flag:
    description: Off everywhere, no lifetime (never a finding, it looks like a new flag).
    dev: { enabled: false }
    prod: { enabled: false }
  kill_switch:
    description: Permanent, fully on.
    lifetime: permanent
    dev: { enabled: true }
    prod: { enabled: true }
  with_list:
    description: On, but has a list.
    lifetime: temporary
    dev: { enabled: true }
    prod: { enabled: true, allow: ["@beta_testers"] }
`;
  const clock = () => new Date("2026-12-13T23:59:59Z");
  it("prints warnings after the ok line and exits 0, on a fixed date", async () => {
    const c = capture();
    expect(await run(["check", "flags"], c.io(instanceWith(text), clock))).toBe(0);
    expect(c.out.join("")).toBe("ok: 1 project (pallet)\n");
    const err = c.err.join("");
    expect(err).toContain("warning: pallet/expired_flag expired on 2026-12-12");
    expect(err).not.toContain("due_today");
    expect(err).toContain("warning: pallet/finished_rollout is ready to remove");
    expect(err).not.toContain("dead_flag is ready");
    expect(err).not.toContain("kill_switch");
    expect(err).not.toContain("with_list");
    expect(err).not.toContain("expired_flag is ready");
    expect(err).toContain('warning: pallet: segment "unused_one" is not referenced');
    expect(err).not.toContain('segment "beta_testers"');
    expect(err).toContain("warning: pallet: 1 flag has no lifetime; set lifetime: temporary or permanent");
  });
  it("does not flag a temporary flag that is off in every environment", async () => {
    const c = capture();
    const off = "project: pallet\nenvironments: [dev, prod]\nflags:\n  fresh:\n    description: x\n    lifetime: temporary\n    dev: { enabled: false }\n    prod: { enabled: false }\n";
    expect(await run(["check", "flags"], c.io(instanceWith(off), clock))).toBe(0);
    expect(c.err).toEqual([]);
  });
  it("uses UTC: one second into the next day, the flag due today is expired", async () => {
    const c = capture();
    await run(["check", "flags"], c.io(instanceWith(text), () => new Date("2026-12-14T00:00:00Z")));
    expect(c.err.join("")).toContain("pallet/due_today expired on 2026-12-13");
  });
  it("is silent for a file with nothing to report", async () => {
    const c = capture();
    const clean = "project: pallet\nenvironments: [dev]\nflags:\n  f:\n    description: x\n    lifetime: permanent\n    dev: { enabled: true, rollout: 5 }\n";
    expect(await run(["check", "flags"], c.io(instanceWith(clean), clock))).toBe(0);
    expect(c.err).toEqual([]);
  });
  it("still fails on problems, with no findings", async () => {
    const c = capture();
    expect(await run(["check", "flags"], c.io(instanceWith(text.replace("lifetime: permanent", "expires: 2027-01-01")), clock))).toBe(1);
    expect(c.err.join("")).not.toContain("ready to remove");
  });
});

describe("switch set keeps lifecycle fields and references", () => {
  it("changes only the targeted value", () => {
    const text = `# Pallet flags
project: pallet
environments: [dev, prod]
segments:
  beta_testers:
    description: Pilot stores.   # pilot
    keys: [k_9f2a]
flags:
  # new search
  beta_search:
    description: New search.
    lifetime: temporary
    expires: 2027-02-28   # review in Q1
    dev: { enabled: true }
    prod: { enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01] }
`;
    const next = setFlag(text, { name: "pallet.yaml", project: "pallet", env: "prod", flag: "beta_search", rollout: 30, enabled: false });
    expect(next).toBe(text.replace("{ enabled: true, rollout: 0,", "{ enabled: false, rollout: 30,"));
  });
});

describe("generated validator", () => {
  it("accepts the same lifecycle and segment file as runtime Ajv", () => {
    const text = file(
      `segments:\n  a:\n    description: A.\n    keys: [k1]\nflags:\n  f:\n    description: x\n    lifetime: temporary\n    expires: 2027-02-28\n    dev: { enabled: true, allow: ["@a"] }\n    prod: { enabled: true }\n`,
    );
    expect(parseStandalone(text).problems).toEqual([]);
    expect(problemsOf(text)).toEqual([]);
  });
});

describe("switch set on the command line (what the toggle workflow runs)", () => {
  it("keeps lifecycle fields, segments and references after a run", async () => {
    const text = `project: pallet
environments: [dev, prod]
segments:
  beta_testers:
    description: Pilot stores.
    keys: [k_9f2a]
flags:
  beta_search:
    description: New search.
    lifetime: temporary
    expires: 2027-02-28
    dev: { enabled: true }
    prod: { enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01] }
`;
    const dir = instanceWith(text);
    const c = capture();
    const code = await run(["set", "flags", "--project", "pallet", "--env", "prod", "--flag", "beta_search", "--rollout", "25"], c.io(dir));
    expect(code, c.err.join("")).toBe(0);
    expect(readFileSync(join(dir, "flags", "pallet.yaml"), "utf8")).toBe(text.replace("rollout: 0", "rollout: 25"));
  });
});
