import { describe, expect, it } from "vitest";
import { NO_FILTERS, isSerious, matchesFlag, onInProd, partialRollout, visibleProjects } from "../src/filters.js";
import { makeState } from "./fixtures.js";

const base = makeState();
const withFlags = () => {
  const s = makeState();
  s.projects["shop"]!.flags["checkout"]!.states["production"] = { enabled: true, rollout: 25 };
  s.projects["shop"]!.flags["banner"]!.states["staging"] = { enabled: true, rollout: 100 };
  s.projects["blog"] = {
    sha: "f2",
    environments: ["staging", "production"],
    flags: { comments: { description: "Reader comments", findings: [], states: { staging: { enabled: false, rollout: 100 }, production: { enabled: false, rollout: 100 } } } },
  };
  return s;
};

describe("filters", () => {
  it("treats pull request environments, and prod or production, as serious", () => {
    expect(isSerious(base.environments, "production")).toBe(true);
    expect(isSerious(base.environments, "staging")).toBe(false);
    expect(isSerious({ prod: { change: "direct", emergency_off: false } }, "prod")).toBe(true);
    expect(isSerious({}, "anything")).toBe(true); // an unconfigured environment is a pull request one
  });
  it("matches the name or the description, ignoring case and spaces around", () => {
    const flag = base.projects["shop"]!.flags["checkout"]!;
    expect(matchesFlag("checkout", flag, base.environments, { ...NO_FILTERS, query: "  CHECK " })).toBe(true);
    expect(matchesFlag("checkout", flag, base.environments, { ...NO_FILTERS, query: "new check" })).toBe(true);
    expect(matchesFlag("checkout", flag, base.environments, { ...NO_FILTERS, query: "banner" })).toBe(false);
  });
  it("On in prod: enabled with a rollout above 0 in a serious environment only", () => {
    const s = withFlags();
    const flags = s.projects["shop"]!.flags;
    expect(onInProd(flags["checkout"]!, s.environments)).toBe(true);
    expect(onInProd(flags["banner"]!, s.environments)).toBe(false); // on in staging, a direct environment
    flags["checkout"]!.states["production"] = { enabled: true, rollout: 0 };
    expect(onInProd(flags["checkout"]!, s.environments)).toBe(false);
  });
  it("Partial rollout: enabled with a rollout between 0 and 100 in some environment", () => {
    const s = withFlags();
    expect(partialRollout(s.projects["shop"]!.flags["checkout"]!)).toBe(true);
    expect(partialRollout(s.projects["shop"]!.flags["banner"]!)).toBe(false);
    expect(partialRollout({ description: "d", findings: [], states: { a: { enabled: false, rollout: 50 } } })).toBe(false);
  });
  it("lists projects and flags sorted, and drops projects without a match while filtering", () => {
    const s = withFlags();
    expect(visibleProjects(s, NO_FILTERS).map((v) => [v.project, v.flags])).toEqual([
      ["blog", ["comments"]],
      ["shop", ["banner", "checkout"]],
    ]);
    expect(visibleProjects(s, { ...NO_FILTERS, onInProd: true }).map((v) => [v.project, v.flags, v.total])).toEqual([["shop", ["checkout"], 2]]);
    expect(visibleProjects(s, { ...NO_FILTERS, project: "blog" }).map((v) => v.project)).toEqual(["blog"]);
    expect(visibleProjects(s, { ...NO_FILTERS, query: "zzz" })).toEqual([]);
  });
  it("keeps a project without flags when nothing is filtered", () => {
    const s = makeState();
    s.projects["empty"] = { sha: "f3", environments: ["staging"], flags: {} };
    expect(visibleProjects(s, NO_FILTERS).map((v) => v.project)).toContain("empty");
    expect(visibleProjects(s, { ...NO_FILTERS, query: "a" }).map((v) => v.project)).not.toContain("empty");
  });
});
