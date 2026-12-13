import { describe, expect, it } from "vitest";
import { createStore } from "../src/store.js";
import { apiError, fakeApi, makeState, SHA } from "./fixtures.js";

const change = { type: "set", project: "shop", sha: "f1", environment: "staging", flag: "checkout", enabled: false } as const;

describe("store", () => {
  it("asks for the session first, then the state", async () => {
    const api = fakeApi();
    const store = createStore({ api });
    await store.init();
    expect(api.calls).toEqual(["session", "state"]);
    expect(store.phase()).toBe("ready");
    expect(store.session()?.login).toBe("octo");
    store.stop();
  });
  it("reads the served revision from /healthz without a contract change, and tolerates a failure", async () => {
    const api = fakeApi();
    const store = createStore({ api });
    await store.init();
    await new Promise((r) => setTimeout(r, 0));
    expect(store.live()).toBe("b".repeat(40));
    api.next.health = async () => {
      throw apiError(0, "network");
    };
    await store.reload();
    await new Promise((r) => setTimeout(r, 0));
    expect(store.live()).toBeUndefined();
    expect(store.phase()).toBe("ready");
    store.stop();
  });
  it("shows the sign-in view on 401 without loading the state", async () => {
    const api = fakeApi();
    api.next.session = async () => {
      throw apiError(401, "unauthorized");
    };
    const store = createStore({ api });
    await store.init();
    expect(store.phase()).toBe("signedOut");
    expect(api.calls).toEqual(["session"]);
  });
  it("reloads and tells the user on a conflict", async () => {
    const api = fakeApi();
    const store = createStore({ api });
    await store.init();
    api.next.change = async () => {
      throw apiError(409, "conflict");
    };
    expect(await store.apply(change)).toBe(false);
    expect(api.calls.filter((c) => c === "state")).toHaveLength(2);
    expect(store.notice()?.kind).toBe("error");
    expect(store.status()).toBeUndefined();
    store.stop();
  });
  it("tells the user, as information, when the toggle workflow could not be updated", async () => {
    const api = fakeApi();
    const store = createStore({ api, pollMs: 5 });
    await store.init();
    api.next.change = async () => ({
      route: "direct",
      file: "flags/shop.yaml",
      sha: "f2",
      commit: { sha: SHA, url: "https://x/c" },
      warning: "toggle_workflow",
    });
    expect(await store.apply(change)).toBe(true);
    expect(store.notice()?.kind).toBe("info");
    expect(store.notice()?.text).toContain("switch workflows toggle --write");
    store.stop();
  });
  it("offers a pull request when main is protected, and re-sends with the route", async () => {
    const api = fakeApi();
    const store = createStore({ api });
    await store.init();
    api.next.change = async () => {
      throw apiError(409, "branch_protected", "pull_request");
    };
    expect(await store.apply(change)).toBe(false);
    expect(store.fallback()).toEqual(change);
    api.next.change = async () => ({
      route: "pull_request",
      file: "flags/shop.yaml",
      sha: "f2",
      commit: { sha: SHA, url: "u" },
      pullRequest: { number: 9, url: "https://github.com/a/b/pull/9", branch: "switch/x" },
    });
    expect(await store.acceptFallback()).toBe(true);
    expect(api.changes.at(-1)).toMatchObject({ route: "pull_request" });
    expect(store.status()).toMatchObject({ route: "pull_request", step: "opened", pullRequest: { number: 9 } });
    expect(store.fallback()).toBeUndefined();
    store.stop();
  });
  it("follows a direct change until it is live", async () => {
    const api = fakeApi();
    const steps: string[] = [];
    let n = 0;
    api.next.deploys = async () => {
      n++;
      return n === 1
        ? { sha: SHA, live: false, run: { id: 1, status: "in_progress", conclusion: null, url: "https://run", createdAt: "2026-01-01T00:00:00Z" } }
        : { sha: SHA, live: true, run: { id: 1, status: "completed", conclusion: "success", url: "https://run", createdAt: "2026-01-01T00:00:00Z" } };
    };
    const store = createStore({ api, pollMs: 5 });
    await store.init();
    await store.apply(change);
    expect(store.status()?.step).toBe("waitingDeploy");
    for (let i = 0; i < 100 && store.status()?.step !== "live"; i++) {
      steps.push(store.status()?.step ?? "");
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(store.status()?.step).toBe("live");
    expect(steps).toContain("deploying");
    store.stop();
  });
  it("reports a failed deploy run", async () => {
    const api = fakeApi();
    api.next.deploys = async () => ({ sha: SHA, live: false, run: { id: 1, status: "completed", conclusion: "failure", url: "https://run", createdAt: "2026-01-01T00:00:00Z" } });
    const store = createStore({ api, pollMs: 5 });
    await store.init();
    await store.apply(change);
    for (let i = 0; i < 100 && store.status()?.step !== "failed"; i++) await new Promise((r) => setTimeout(r, 5));
    expect(store.status()).toMatchObject({ step: "failed", runUrl: "https://run" });
    store.stop();
  });
  it("signs out and forgets the data", async () => {
    const api = fakeApi(makeState());
    const store = createStore({ api });
    await store.init();
    await store.signOut();
    expect(api.calls).toContain("logout");
    expect(store.phase()).toBe("signedOut");
    expect(store.state()).toBeUndefined();
  });
  it("signs out when a change is answered 401", async () => {
    const api = fakeApi();
    const store = createStore({ api });
    await store.init();
    api.next.change = async () => {
      throw apiError(401, "unauthorized");
    };
    await store.apply(change);
    expect(store.phase()).toBe("signedOut");
  });
});
