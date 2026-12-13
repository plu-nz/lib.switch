/** Application state and actions of the panel. UI components read the signals and call the actions. */
import { createSignal } from "solid-js";
import type { PanelChange, PanelChangeResult, PanelPullPreview, PanelPullRequest, PanelSession, PanelState } from "../../contract.js";
import { ApiError, type Api } from "./api.js";
import { t } from "./i18n/index.js";
export type Phase = "loading" | "signedOut" | "ready" | "failed";
export type Notice = { kind: "error" | "info"; text: string } | undefined;
export interface ChangeStatus {
  route: "direct" | "pull_request";
  step: "committing" | "waitingDeploy" | "deploying" | "propagating" | "live" | "failed" | "timeout" | "opened" | "closed" | "updated";
  sha?: string;
  runUrl?: string;
  pullRequest?: { number: number; url: string };
}
export interface Store {
  phase(): Phase;
  session(): PanelSession | undefined;
  state(): PanelState | undefined;
  notice(): Notice;
  status(): ChangeStatus | undefined;
  busy(): boolean;
  /** Revision the Worker serves (`/healthz`); undefined until known or when the call fails. */
  live(): string | undefined;
  /** A change that GitHub refused because main is protected, waiting for the user to accept a pull request. */
  fallback(): PanelChange | undefined;
  signInFailed(): boolean;
  init(): Promise<void>;
  reload(): Promise<void>;
  /** Applies a change; resolves true when it succeeded (the dialog may close). */
  apply(change: PanelChange): Promise<boolean>;
  acceptFallback(): Promise<boolean>;
  /** What accepting a pull request would change; rejects like the API. */
  previewPull(pr: PanelPullRequest): Promise<PanelPullPreview>;
  /** Accepts (merges) a pull request; resolves true when it merged. */
  acceptPull(pr: PanelPullRequest): Promise<boolean>;
  /** Discards (closes) a pull request; resolves true when it closed. */
  discardPull(pr: PanelPullRequest): Promise<boolean>;
  /** Rewrites a conflicting pull request on top of main; resolves true when it updated. */
  updatePull(pr: PanelPullRequest): Promise<boolean>;
  dismissFallback(): void;
  dismissNotice(): void;
  dismissStatus(): void;
  signOut(): Promise<void>;
  stop(): void;
}
export interface StoreOptions {
  api: Api;
  /** Delay between deploy polls in milliseconds. */
  pollMs?: number;
  /** Give up on a deploy after this many milliseconds. */
  deployTimeoutMs?: number;
  /** True when the sign-in redirect reported a failure (`/?auth=failed`). */
  authFailed?: boolean;
}
export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return t("error.generic");
  switch (error.code) {
    case "forbidden":
      return t("error.forbidden");
    case "invalid":
    case "bad_request":
      return t("error.invalid", { problems: error.problems.join("; ") || error.code });
    case "not_found":
      return t("error.notFound");
    case "upstream":
    case "network":
      return t("error.upstream");
    case "branch_protected":
      return t("error.protected");
    case "not_configured":
      return t("auth.notConfigured");
    default:
      return t("error.generic");
  }
}
export function createStore(options: StoreOptions): Store {
  const { api } = options;
  const [phase, setPhase] = createSignal<Phase>("loading");
  const [session, setSession] = createSignal<PanelSession | undefined>(undefined);
  const [state, setState] = createSignal<PanelState | undefined>(undefined);
  const [notice, setNotice] = createSignal<Notice>(undefined);
  const [status, setStatus] = createSignal<ChangeStatus | undefined>(undefined);
  const [busy, setBusy] = createSignal(false);
  const [live, setLive] = createSignal<string | undefined>(undefined);
  const [fallback, setFallback] = createSignal<PanelChange | undefined>(undefined);
  const [signInFailed, setSignInFailed] = createSignal(options.authFailed === true);
  let generation = 0; // a new change cancels the previous deploy poll
  let stopped = false;
  const signedOut = (expired: boolean) => {
    generation++;
    setSession(undefined);
    setState(undefined);
    setStatus(undefined);
    setPhase("signedOut");
    if (expired) setNotice({ kind: "error", text: t("auth.expired") });
  };
  /** Reads the served revision; any failure leaves it unknown, which the page shows as such. */
  async function loadLive(): Promise<void> {
    try {
      const h = await api.health();
      setLive(typeof h.revision === "string" ? h.revision : undefined);
    } catch {
      setLive(undefined);
    }
  }
  /** Loads the state; returns false when the user was signed out or the load failed. */
  async function load(): Promise<boolean> {
    try {
      setState(await api.state());
      setPhase("ready");
      void loadLive();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) signedOut(true);
      else if (error instanceof ApiError && error.code === "not_configured") {
        setSignInFailed(false);
        setPhase("failed");
        setNotice({ kind: "error", text: t("auth.notConfigured") });
      } else {
        setPhase(state() ? "ready" : "failed");
        setNotice({ kind: "error", text: t("state.loadFailed", { detail: describeError(error) }) });
      }
      return false;
    }
  }
  async function poll(sha: string, mine: number): Promise<void> {
    const every = options.pollMs ?? 4000;
    const until = Date.now() + (options.deployTimeoutMs ?? 10 * 60_000);
    const set = (patch: Partial<ChangeStatus>) => {
      if (mine === generation) setStatus((s) => (s ? { ...s, ...patch } : s));
    };
    set({ step: "waitingDeploy" });
    while (mine === generation && !stopped) {
      if (Date.now() > until) return set({ step: "timeout" });
      await new Promise((r) => setTimeout(r, every));
      if (mine !== generation || stopped) return;
      try {
        const d = await api.deploys(sha);
        if (d.live) {
          void loadLive();
          return set({ step: "live", ...(d.run ? { runUrl: d.run.url } : {}) });
        }
        if (!d.run) set({ step: "waitingDeploy" });
        else if (d.run.status !== "completed") set({ step: "deploying", runUrl: d.run.url });
        else if (d.run.conclusion === "success") set({ step: "propagating", runUrl: d.run.url });
        else return set({ step: "failed", runUrl: d.run.url });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return signedOut(true);
        // A transient failure: keep polling until the timeout.
      }
    }
  }
  async function apply(change: PanelChange): Promise<boolean> {
    if (busy()) return false;
    setBusy(true);
    setNotice(undefined);
    setFallback(undefined);
    const mine = ++generation;
    setStatus({ route: "direct", step: "committing" });
    try {
      const result: PanelChangeResult = await api.change(change);
      setStatus(
        result.route === "pull_request" && result.pullRequest
          ? { route: "pull_request", step: "opened", pullRequest: { number: result.pullRequest.number, url: result.pullRequest.url } }
          : { route: "direct", step: "waitingDeploy", sha: result.commit.sha },
      );
      await load();
      if (result.warning === "toggle_workflow") setNotice({ kind: "info", text: t("workflow.notUpdated") });
      if (result.route === "direct") void poll(result.commit.sha, mine);
      return true;
    } catch (error) {
      setStatus(undefined);
      if (error instanceof ApiError && error.status === 401) signedOut(true);
      else if (error instanceof ApiError && error.code === "conflict") {
        setNotice({ kind: "error", text: t("conflict.message") });
        await load();
      } else if (error instanceof ApiError && error.code === "branch_protected") {
        setFallback(change);
      } else {
        setNotice({ kind: "error", text: describeError(error) });
      }
      return false;
    } finally {
      setBusy(false);
    }
  }
  /** Runs an action on a pull request, then reloads; failures become notices. */
  async function pullAction(pr: PanelPullRequest, action: "merge" | "close" | "update"): Promise<boolean> {
    if (busy()) return false;
    setBusy(true);
    setNotice(undefined);
    setFallback(undefined);
    const mine = ++generation;
    setStatus({ route: "direct", step: "committing" });
    try {
      const result = await api.pullAction(action, pr.number, pr.sha);
      if (result.action === "merged" && result.commit) {
        setStatus({ route: "direct", step: "waitingDeploy", sha: result.commit.sha });
        await load();
        void poll(result.commit.sha, mine);
      } else {
        setStatus({ route: "pull_request", step: result.action === "closed" ? "closed" : "updated", pullRequest: { number: pr.number, url: pr.url } });
        await load();
      }
      return true;
    } catch (error) {
      setStatus(undefined);
      if (error instanceof ApiError && error.status === 401) signedOut(true);
      else if (error instanceof ApiError && error.code === "conflict") {
        // With problems it is a real conflict between pull requests; without, the page was stale.
        setNotice({
          kind: "error",
          text: error.problems.length > 0 ? t("error.pullConflict", { problems: error.problems.join("; ") }) : t("conflict.message"),
        });
        await load();
      } else {
        setNotice({ kind: "error", text: describeError(error) });
        if (error instanceof ApiError && error.code === "invalid") await load();
      }
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    phase,
    session,
    state,
    notice,
    status,
    busy,
    live,
    fallback,
    signInFailed,
    async init() {
      try {
        setSession(await api.session());
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          setPhase("signedOut");
        } else if (error instanceof ApiError && error.code === "not_configured") {
          setPhase("failed");
          setNotice({ kind: "error", text: t("auth.notConfigured") });
        } else {
          setPhase("failed");
          setNotice({ kind: "error", text: t("state.loadFailed", { detail: describeError(error) }) });
        }
        return;
      }
      await load();
    },
    reload: async () => void (await load()),
    apply,
    async acceptFallback() {
      const change = fallback();
      if (!change) return false;
      setFallback(undefined);
      return apply(change.type === "create_project" ? change : ({ ...change, route: "pull_request" } as PanelChange));
    },
    async previewPull(pr) {
      try {
        return await api.pullPreview(pr.number);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) signedOut(true);
        throw error;
      }
    },
    acceptPull: (pr) => pullAction(pr, "merge"),
    discardPull: (pr) => pullAction(pr, "close"),
    updatePull: (pr) => pullAction(pr, "update"),
    dismissFallback: () => setFallback(undefined),
    dismissNotice: () => setNotice(undefined),
    dismissStatus: () => {
      generation++;
      setStatus(undefined);
    },
    async signOut() {
      try {
        await api.logout();
      } catch {
        // The cookie is cleared server-side on success; on failure the next call reports 401.
      }
      signedOut(false);
    },
    stop() {
      stopped = true;
      generation++;
    },
  };
}
