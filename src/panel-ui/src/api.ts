import {
  HEALTH_PATH,
  PANEL_CHANGES_PATH,
  PANEL_DEPLOYS_PATH,
  PANEL_HEADER,
  PANEL_PULLS_PREFIX,
  PANEL_LOGOUT_PATH,
  PANEL_SESSION_PATH,
  PANEL_STATE_PATH,
  type PanelChange,
  type PanelChangeResult,
  type PanelDeploys,
  type PanelErrorCode,
  type PanelErrorResponse,
  type PanelPullPreview,
  type PanelPullResult,
  type PanelSession,
  type PanelState,
} from "../../contract.js";
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: PanelErrorCode | "network",
    readonly problems: string[] = [],
    readonly fallback?: "pull_request",
  ) {
    super(code);
  }
}
export interface Api {
  session(): Promise<PanelSession>;
  state(): Promise<PanelState>;
  change(change: PanelChange): Promise<PanelChangeResult>;
  deploys(sha: string): Promise<PanelDeploys>;
  /** What accepting a pull request would change. */
  pullPreview(number: number): Promise<PanelPullPreview>;
  /** Accepts (merges), discards (closes) or updates a pull request; `sha` is the head the user saw. */
  pullAction(action: "merge" | "close" | "update", number: number, sha: string): Promise<PanelPullResult>;
  logout(): Promise<void>;
  /** The revision the Worker serves, from the same-origin `/healthz`. */
  health(): Promise<{ revision: string }>;
}
/**
 * The panel API client. Calls run one at a time: a refresh token is single use, so two requests
 * racing on an expired access token could sign the user out.
 */
export function createApi(fetchImpl: typeof fetch = (input, init) => fetch(input, init)): Api {
  let tail: Promise<unknown> = Promise.resolve();
  function send<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const run = async (): Promise<T> => {
      const headers: Record<string, string> = { Accept: "application/json" };
      const init: RequestInit = { method, headers, credentials: "same-origin", cache: "no-store" };
      if (method === "POST") {
        headers["Content-Type"] = "application/json";
        headers[PANEL_HEADER] = "1";
        init.body = JSON.stringify(body ?? {});
      }
      let res: Response;
      try {
        res = await fetchImpl(path, init);
      } catch {
        throw new ApiError(0, "network");
      }
      const text = await res.text();
      let parsed: unknown;
      try {
        parsed = text === "" ? undefined : JSON.parse(text);
      } catch {
        parsed = undefined;
      }
      if (!res.ok) {
        const e = (parsed ?? {}) as Partial<PanelErrorResponse>;
        throw new ApiError(res.status, e.error ?? "internal", e.problems ?? [], e.fallback);
      }
      return parsed as T;
    };
    const next = tail.then(run, run);
    tail = next.catch(() => undefined);
    return next;
  }
  return {
    session: () => send("GET", PANEL_SESSION_PATH),
    state: () => send("GET", PANEL_STATE_PATH),
    change: (change) => send("POST", PANEL_CHANGES_PATH, change),
    deploys: (sha) => send("GET", `${PANEL_DEPLOYS_PATH}?sha=${encodeURIComponent(sha)}`),
    pullPreview: (number) => send("GET", `${PANEL_PULLS_PREFIX}${number}`),
    pullAction: (action, number, sha) => send("POST", `${PANEL_PULLS_PREFIX}${number}/${action}`, { sha }),
    health: () => send("GET", HEALTH_PATH),
    logout: async () => {
      await send("POST", PANEL_LOGOUT_PATH, {});
    },
  };
}
