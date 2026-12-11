import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { UI_ASSETS } from "../src/server/panel/ui-assets.generated.js";

const BUDGET = 150 * 1024;

describe("panel UI assets", () => {
  it("stay under 150 KB gzipped in total", () => {
    let total = 0;
    for (const file of Object.values(UI_ASSETS)) {
      const bytes = typeof file.body === "string" ? new TextEncoder().encode(file.body) : file.body;
      total += gzipSync(bytes).length;
    }
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(BUDGET);
  });
  it("use hashed names under /panel/assets/ and an index page at /", () => {
    expect(UI_ASSETS["/"]).toBeDefined();
    for (const path of Object.keys(UI_ASSETS)) {
      if (path !== "/") expect(path).toMatch(/^\/panel\/assets\/[\w-]+-[\w-]{8}\.\w+$/);
    }
  });
  it("contain no eval or Function constructor", () => {
    for (const file of Object.values(UI_ASSETS)) {
      if (typeof file.body === "string") expect(file.body).not.toMatch(/\beval\s*\(|\bnew Function\b/);
    }
  });
});
