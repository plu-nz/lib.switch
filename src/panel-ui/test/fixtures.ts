import type { PanelChange, PanelChangeResult, PanelDeploys, PanelPullPreview, PanelPullResult, PanelSession, PanelState } from "../../contract.js";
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
            findings: [],
            states: { staging: { enabled: true, rollout: 100 }, production: { enabled: false, rollout: 100 } },
          },
          banner: { description: "Banner", findings: [], states: { staging: { enabled: false, rollout: 100 }, production: { enabled: false, rollout: 100 } } },
        },
      },
    },
    invalid: [],
    pullRequests: [{ number: 7, title: "Enable x", url: "https://github.com/a/b/pull/7", author: "octo", createdAt: "2026-01-01T00:00:00Z", sha: "c".repeat(40), conflicting: false }],
    ...over,
  };
}

export interface FakeApi extends Api {
  calls: string[];
  changes: PanelChange[];
  pullActions: { action: string; number: number; sha: string }[];
  next: { session?: () => Promise<PanelSession>; state?: () => Promise<PanelState>; change?: (c: PanelChange) => Promise<PanelChangeResult>; deploys?: () => Promise<PanelDeploys>; pullPreview?: () => Promise<PanelPullPreview>; pullAction?: (action: string) => Promise<PanelPullResult>; health?: () => Promise<{ revision: string }> };
}

export function fakeApi(state: PanelState = makeState()): FakeApi {
  const api: FakeApi = {
    calls: [],
    changes: [],
    pullActions: [],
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
    pullPreview: async (number) => {
      api.calls.push("pullPreview");
      if (api.next.pullPreview) return api.next.pullPreview();
      return { number, title: "Enable x", url: "https://github.com/a/b/pull/7", sha: "c".repeat(40), files: ["flags/shop.yaml"], environments: ["production"], mergeable: true };
    },
    pullAction: async (action, number, sha) => {
      api.calls.push(`pull:${action}`);
      api.pullActions.push({ action, number, sha });
      if (api.next.pullAction) return api.next.pullAction(action);
      if (action === "merge") return { action: "merged", number, commit: { sha: SHA, url: "https://x/c" } };
      return action === "close" ? { action: "closed", number } : { action: "updated", number, sha: "d".repeat(40) };
    },
    logout: async () => void api.calls.push("logout"),
    // Not recorded in `calls`: it is a best-effort read that tests of the other calls should not depend on.
    health: async () => (api.next.health ? api.next.health() : { revision: state.revision }),
  };
  return api;
}
export const apiError = (status: number, code: ConstructorParameters<typeof ApiError>[1], fallback?: "pull_request") =>
  new ApiError(status, code, [], fallback);
