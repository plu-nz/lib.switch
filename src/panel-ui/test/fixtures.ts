import type { PanelChange, PanelChangeResult, PanelDeploys, PanelSession, PanelState } from "../../contract.js";
import { ApiError, type Api } from "../src/api.js";

export const SHA = "a".repeat(40);
export const session: PanelSession = { login: "octo", avatarUrl: "https://avatars.githubusercontent.com/u/1" };

export function makeState(over: Partial<PanelState> = {}): PanelState {
  return {
    repository: "acme/instance",
    revision: "b".repeat(40),
    canPush: true,
    environments: {
      staging: { change: "direct", emergency_off: false },
      production: { change: "pull_request", emergency_off: true },
    },
    projects: {
      shop: {
        sha: "f1",
        environments: ["staging", "production"],
        flags: {
          checkout: {
            description: "New checkout",
            states: { staging: { enabled: true, rollout: 100 }, production: { enabled: false, rollout: 100 } },
          },
          banner: { description: "Banner", states: { staging: { enabled: false, rollout: 100 }, production: { enabled: false, rollout: 100 } } },
        },
      },
    },
    invalid: [],
    pullRequests: [{ number: 7, title: "Enable x", url: "https://github.com/a/b/pull/7", author: "octo", createdAt: "2026-01-01T00:00:00Z" }],
    ...over,
  };
}

export interface FakeApi extends Api {
  calls: string[];
  changes: PanelChange[];
  next: { session?: () => Promise<PanelSession>; state?: () => Promise<PanelState>; change?: (c: PanelChange) => Promise<PanelChangeResult>; deploys?: () => Promise<PanelDeploys>; health?: () => Promise<{ revision: string }> };
}

export function fakeApi(state: PanelState = makeState()): FakeApi {
  const api: FakeApi = {
    calls: [],
    changes: [],
    next: {},
    session: async () => (api.calls.push("session"), api.next.session ? api.next.session() : session),
    state: async () => (api.calls.push("state"), api.next.state ? api.next.state() : state),
    change: async (c) => {
      api.calls.push("change");
      api.changes.push(c);
      if (api.next.change) return api.next.change(c);
      return { route: "direct", file: "flags/shop.yaml", sha: "f2", commit: { sha: SHA, url: "https://x/c" } };
    },
    deploys: async () => (api.calls.push("deploys"), api.next.deploys ? api.next.deploys() : { sha: SHA, live: true, run: null }),
    logout: async () => void api.calls.push("logout"),
    // Not recorded in `calls`: it is a best-effort read that tests of the other calls should not depend on.
    health: async () => (api.next.health ? api.next.health() : { revision: state.revision }),
  };
  return api;
}
export const apiError = (status: number, code: ConstructorParameters<typeof ApiError>[1], fallback?: "pull_request") =>
  new ApiError(status, code, [], fallback);
