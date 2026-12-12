/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import config from "../schema/config.schema.json" with { type: "json" };
import {
  REPOSITORY_RE,
  VARIABLE_NAME_RE,
  WORKER_NAME_RE,
} from "../src/contract.js";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  exports: Record<string, unknown>;
};

describe("package exports", () => {
  it("lists the subpaths of the contract", () => {
    expect(Object.keys(pkg.exports)).toEqual([
      "./client",
      "./backend",
      "./server",
      "./cloudflare",
      "./node",
      "./worker",
      "./schema/flags.schema.json",
      "./schema/config.schema.json",
      "./schema/rules.schema.json",
      "./package.json",
    ]);
  });

  it("keeps ./worker as an alias of ./cloudflare", () => {
    expect(pkg.exports["./worker"]).toEqual(pkg.exports["./cloudflare"]);
  });
});

describe("config schema and contract agree", () => {
  it("uses the contract patterns", () => {
    const props = config.properties;
    expect(props.repository.pattern).toBe(REPOSITORY_RE.source.replaceAll("\\/", "/"));
    expect(props.cloudflare.properties.worker_name.pattern).toBe(WORKER_NAME_RE.source);
    expect(props.cloudflare.properties.account_id_var.pattern).toBe(VARIABLE_NAME_RE.source);
  });
});
