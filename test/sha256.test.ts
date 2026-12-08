/// <reference types="node" />
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256HexSync } from "../src/client/sha256.js";

const node = (data: string): string => createHash("sha256").update(data, "utf8").digest("hex");

describe("sha256HexSync", () => {
  it("matches the published vectors", () => {
    expect(sha256HexSync("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256HexSync("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256HexSync("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("handles the padding boundaries (55, 56, 63, 64, 65, 119, 120 bytes)", () => {
    for (const n of [55, 56, 63, 64, 65, 119, 120, 128]) {
      const text = "a".repeat(n);
      expect(sha256HexSync(text), `${n} bytes`).toBe(node(text));
    }
  });

  it("handles long input (1000 and 1,000,000 repetitions of a)", () => {
    expect(sha256HexSync("a".repeat(1000))).toBe(node("a".repeat(1000)));
    expect(sha256HexSync("a".repeat(1_000_000))).toBe(
      "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0",
    );
  });

  it("hashes non-ASCII text as UTF-8", () => {
    for (const text of ["caf\u00e9", "\u65e5\u672c\u8a9e", "\u{1F600} emoji", "https://switch.plu.nz\nswt_x"]) {
      expect(sha256HexSync(text)).toBe(node(text));
    }
  });
});
