import { describe, expect, it } from "vitest";
import { ReplayConflict, replayFile } from "../src/flags/standalone.js";

const file = (flags: string): string => `# Pallet flags\nproject: pallet\nenvironments: [dev, prod]\nflags:${flags}`;
const flag = (name: string, dev = "{ enabled: false }", prod = "{ enabled: false }", desc = name): string =>
  `\n  # About ${name}.\n  ${name}:\n    description: "${desc}"\n    dev: ${dev}\n    prod: ${prod}`;
const run = (base: string | undefined, head: string, current: string | undefined) => replayFile({ name: "pallet.yaml", base, head, current });

describe("replayFile", () => {
  it("adds two flags created from `flags: {}` and keeps the comments of both", () => {
    const base = "project: pallet\nenvironments: [dev, prod]\nflags: {}\n";
    const a = file(flag("storefront") + "\n");
    const b = file(flag("people") + "\n");
    const onMain = run(base, b, base).text;
    const result = run(base, a, onMain);
    expect(result.applied).toBe(false);
    expect(result.text).toContain("# About people.");
    expect(result.text).toContain("  storefront:");
    expect(result.ops).toEqual([{ type: "add", flag: "storefront" }]);
  });

  it("combines enabled and rollout changes of one flag, and a description change", () => {
    const base = file(flag("x", "{ enabled: true }", "{ enabled: true }"));
    const head = file(flag("x", "{ enabled: true }", "{ enabled: false }", "New text"));
    const current = file(flag("x", "{ enabled: true }", "{ enabled: true, rollout: 30 }"));
    const result = run(base, head, current);
    expect(result.text).toMatch(/prod: \{ enabled: false, rollout: 30 \}|prod: \{ rollout: 30, enabled: false \}/);
    expect(result.text).toContain('description: "New text"');
  });

  it("refuses when main changed the same field to another value, naming flag and environment", () => {
    const base = file(flag("x", "{ enabled: true }"));
    const head = file(flag("x", "{ enabled: true, rollout: 50 }"));
    const current = file(flag("x", "{ enabled: true, rollout: 20 }"));
    try {
      run(base, head, current);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ReplayConflict);
      expect((error as ReplayConflict).flag).toBe("x");
      expect((error as ReplayConflict).environment).toBe("dev");
    }
  });

  it("treats a change main already holds as applied", () => {
    const base = file(flag("x", "{ enabled: false }"));
    const head = file(flag("x", "{ enabled: true }"));
    const current = file(flag("x", "{ enabled: true }") + flag("y"));
    const result = run(base, head, current);
    expect(result.applied).toBe(true);
    expect(result.text).toBe(current);
  });

  it("deletes a flag main did not touch and refuses when main edited it", () => {
    const base = file(flag("x") + flag("y"));
    const head = file(flag("x"));
    expect(run(base, head, base.replace("About y", "About y!")).text).not.toContain("  y:");
    expect(() => run(base, head, base.replace('dev: { enabled: false }\n', 'dev: { enabled: true }\n').replace(/(y:[\s\S]*?)dev: \{ enabled: false \}/, "$1dev: { enabled: true }"))).toThrow(ReplayConflict);
  });

  it("refuses to create a flag main defines differently, and a file created meanwhile", () => {
    const base = "project: pallet\nenvironments: [dev, prod]\nflags: {}\n";
    expect(() => run(base, file(flag("x") + "\n"), file(flag("x", "{ enabled: true }") + "\n"))).toThrow(ReplayConflict);
    expect(() => run(undefined, file(flag("x") + "\n"), base)).toThrow(ReplayConflict);
    expect(run(undefined, base, undefined)).toMatchObject({ text: base, applied: false });
  });

  it("does not replay changes to allow and deny keys", () => {
    const base = file(flag("x"));
    const head = file(flag("x", "{ enabled: false, allow: [a] }"));
    expect(() => run(base, head, base + flag("y"))).toThrow(/allow or deny/);
  });
});

describe("replayFile with lifecycle fields and segments", () => {
  const SEG = "segments:\n  beta_testers:\n    description: Pilot stores.\n    keys: [k_9f2a]\n";
  const withSeg = (flags: string): string => `# Pallet flags\nproject: pallet\nenvironments: [dev, prod]\n${SEG}flags:${flags}`;
  const life = (name: string, extra: string, prod = '{ enabled: true, rollout: 0, allow: ["@beta_testers", k_aa01] }'): string =>
    `\n  ${name}:\n    description: "${name}"\n${extra}    dev: { enabled: true }\n    prod: ${prod}`;

  it("replays a lifecycle edit onto a newer main and keeps segments and references byte for byte", () => {
    const base = withSeg(life("x", "") + "\n" + life("y", "").replace("  y:", "  y:") + "\n");
    const head = base.replace('  x:\n    description: "x"\n', '  x:\n    description: "x"\n    lifetime: temporary\n    expires: 2027-02-28\n');
    const current = base.replace("rollout: 0", "rollout: 10");
    const result = run(base, head, current);
    expect(result.ops).toEqual([{ type: "lifecycle", flag: "x", lifetime: "temporary", expires: "2027-02-28" }]);
    expect(result.text).toBe(
      current.replace('  x:\n    description: "x"\n', '  x:\n    description: "x"\n    lifetime: temporary\n    expires: 2027-02-28\n'),
    );
    expect(result.text).toContain(SEG);
    expect(result.text).toContain('allow: ["@beta_testers", k_aa01]');
  });

  it("replays a rollout change without touching references", () => {
    const base = withSeg(life("x", "lifetime: permanent\n".replace(/^/, "    ")) + "\n");
    const head = base.replace("rollout: 0", "rollout: 30");
    const current = base.replace('description: "x"', 'description: "x"').replace("dev: { enabled: true }", "dev: { enabled: false }");
    const result = run(base, head, current);
    expect(result.text).toBe(current.replace("rollout: 0", "rollout: 30"));
  });

  it("refuses a lifecycle edit that main changed differently, and a pull request that edits segments", () => {
    const base = withSeg(life("x", "") + "\n");
    const mark = '  x:\n    description: "x"\n';
    const head = base.replace(mark, mark + "    lifetime: temporary\n");
    const current = base.replace(mark, mark + "    lifetime: permanent\n");
    expect(() => run(base, head, current)).toThrow(ReplayConflict);
    const editsSegment = base.replace("keys: [k_9f2a]", "keys: [k_9f2a, k_new]");
    expect(() => run(base, editsSegment, base.replace("rollout: 0", "rollout: 5"))).toThrow(/edits segments/);
  });

  it("creates a flag with its lifecycle fields when main lacks it", () => {
    const base = withSeg(life("x", "") + "\n");
    const head = base + life("z", "    lifetime: temporary\n    expires: 2027-01-31\n", "{ enabled: false }").replace("dev: { enabled: true }", "dev: { enabled: false }") + "\n";
    const current = base.replace("rollout: 0", "rollout: 5");
    const result = run(base, head, current);
    expect(result.text).toContain("  z:\n    description: \"z\"\n    lifetime: temporary\n    expires: 2027-01-31\n");
  });
});
