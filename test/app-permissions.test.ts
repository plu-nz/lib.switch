/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_PERMISSIONS, BACKEND_APP_PERMISSIONS } from "../src/compiler/github-app.js";
import { GithubMock, appMayCall } from "./github-mock.js";

// The in-memory GitHub answers 403 for any endpoint the registered App is not granted, like GitHub.
describe("GitHub App permissions", () => {
  it("the mock refuses endpoints outside the granted permissions", () => {
    expect(appMayCall("GET", "/issues", APP_PERMISSIONS)).toBe(false);
    expect(appMayCall("GET", "/pulls", APP_PERMISSIONS)).toBe(true);
    expect(appMayCall("POST", "/issues/3/labels", APP_PERMISSIONS)).toBe(true);
    expect(appMayCall("DELETE", "/git/refs/heads/x", APP_PERMISSIONS)).toBe(true);
    expect(appMayCall("PUT", "/pulls/3/merge", APP_PERMISSIONS)).toBe(true);
    expect(appMayCall("DELETE", "/issues/3", APP_PERMISSIONS)).toBe(false);
    expect(appMayCall("GET", "/pulls", { metadata: "read" })).toBe(false);
  });

  it("the mock answers 403 to GET /issues with a user token", async () => {
    const gh = new GithubMock();
    const r = await gh.fetch("https://api.github.com/repos/plu-nz/ops.switch/issues?labels=switch", {
      headers: { Authorization: "Bearer ghu_1" },
    });
    expect(r.status).toBe(403);
  });

  it("the panel App may write workflow files, the backend App may not", () => {
    expect(APP_PERMISSIONS["workflows"]).toBe("write");
    expect(BACKEND_APP_PERMISSIONS["workflows"]).toBeUndefined();
  });
  it("docs/adopting.md names exactly the permissions `switch github-app` registers", () => {
    const text = readFileSync(new URL("../docs/adopting.md", import.meta.url), "utf8");
    const line = /repository permissions ([^\n]*?), no webhook/.exec(text)?.[1] ?? "";
    const documented = [...line.matchAll(/([A-Za-z ]+?) \((read|write)\)/g)].map(
      (m) => `${(m[1] as string).replace(/^,?\s*(and\s+)?/, "").trim().toLowerCase().replace(/ /g, "_")}=${m[2] as string}`,
    );
    const registered = Object.entries(APP_PERMISSIONS).map(([k, v]) => `${k}=${v}`);
    expect(documented.sort()).toEqual(registered.sort());
  });
});
