import { describe, expect, it } from "vitest";
import vectors from "./vectors.json" with { type: "json" };
import { FLAG_RE, KEY_RE, PROJECT_RE, TOKEN_RE } from "../src/contract.js";
import {
  bucket,
  etagFor,
  evaluate,
  ifNoneMatchMatches,
  serializeBody,
  sha256Hex,
} from "../src/rollout.js";

describe("bucket", () => {
  for (const v of vectors.buckets) {
    it(`${v.flag} / ${v.key} = ${v.bucket}`, async () => {
      expect(await bucket(v.flag, v.key)).toBe(v.bucket);
    });
  }
});

describe("evaluate", () => {
  const flags = {
    opening_csv: { enabled: true, rollout: 100 },
    new_scanner: { enabled: true, rollout: 40 },
    off_flag: { enabled: false, rollout: 100 },
    zero: { enabled: true, rollout: 0 },
  };

  it("without a key only 100% flags are true, keys sorted", async () => {
    const result = await evaluate(flags);
    expect(result).toEqual({
      new_scanner: false,
      off_flag: false,
      opening_csv: true,
      zero: false,
    });
    expect(Object.keys(result)).toEqual(["new_scanner", "off_flag", "opening_csv", "zero"]);
  });

  it("includes a flag only while bucket < rollout", async () => {
    // bucket(new_scanner, "a") = 40: rollout 40 excludes it, 41 includes it.
    expect((await evaluate({ new_scanner: { enabled: true, rollout: 40 } }, "a")).new_scanner).toBe(false);
    expect((await evaluate({ new_scanner: { enabled: true, rollout: 41 } }, "a")).new_scanner).toBe(true);
  });

  it("off wins over rollout", async () => {
    expect((await evaluate({ f: { enabled: false, rollout: 100 } }, "a")).f).toBe(false);
  });
});

describe("etag", () => {
  it("matches the vector", async () => {
    expect(await etagFor(vectors.etag.body)).toBe(vectors.etag.etag);
  });

  it("serializes the body exactly as the vector", () => {
    expect(
      serializeBody(
        { opening_csv: true, new_scanner: false },
        "0123456789abcdef0123456789abcdef01234567",
      ),
    ).toBe(vectors.etag.body);
  });

  it("If-None-Match comparison", () => {
    const tag = 'W/"abc"';
    expect(ifNoneMatchMatches('W/"abc"', tag)).toBe(true);
    expect(ifNoneMatchMatches('"abc"', tag)).toBe(true);
    expect(ifNoneMatchMatches('"x", W/"abc"', tag)).toBe(true);
    expect(ifNoneMatchMatches("*", tag)).toBe(true);
    expect(ifNoneMatchMatches('"x"', tag)).toBe(false);
    expect(ifNoneMatchMatches(null, tag)).toBe(false);
    expect(ifNoneMatchMatches("", tag)).toBe(false);
  });
});

describe("token hash", () => {
  it("matches the vector", async () => {
    expect(await sha256Hex(vectors.tokenHash.token)).toBe(vectors.tokenHash.sha256);
  });
});

describe("name patterns", () => {
  it("accepts and rejects", () => {
    expect(PROJECT_RE.test("stock")).toBe(true);
    expect(PROJECT_RE.test("Stock")).toBe(false);
    expect(PROJECT_RE.test("a".repeat(32))).toBe(false);
    expect(FLAG_RE.test("opening_csv")).toBe(true);
    expect(FLAG_RE.test("1flag")).toBe(false);
    expect(KEY_RE.test("a")).toBe(true);
    expect(KEY_RE.test("has space")).toBe(false);
    expect(KEY_RE.test("")).toBe(false);
    expect(KEY_RE.test("k".repeat(129))).toBe(false);
    expect(TOKEN_RE.test("swt_" + "A".repeat(43))).toBe(true);
    expect(TOKEN_RE.test("swt_" + "A".repeat(42))).toBe(false);
  });
});
