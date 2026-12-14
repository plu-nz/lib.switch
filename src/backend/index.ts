/**
 * Server-side SDK, exported as `@plunz/switch/backend`. It keeps a local copy of the rules of one
 * project and environment, refreshed by conditional polling, and answers `isEnabled` synchronously.
 * Runtime-neutral: Workers, Node, Bun and Deno (no Node APIs, no logging).
 */
import { ENVIRONMENT_RE, PROJECT_RE, type FlagValue, type RulesDocument } from "../contract.js";
import { isEnabledSync, variantValueSync } from "../rollout.js";
import { parseRules } from "../rules.js";
import { MAX_BACKOFF_MS, backoffDelay } from "./backoff.js";
import type { SwitchSource } from "./sources.js";

export {
  fromGitHub,
  fromServer,
  type AppAuth,
  type GitHubSource,
  type GitHubSourceOptions,
  type ServerSource,
  type ServerSourceOptions,
  type SwitchSource,
} from "./sources.js";

export const DEFAULT_POLL_MS = 60_000;
export const MIN_POLL_MS = 15_000;
export { MAX_BACKOFF_MS };

export interface SwitchBackendOptions<D extends Record<string, FlagValue>> {
  project: string;
  environment: string;
  /** What each flag answers until rules arrive, and for a flag the rules do not mention. */
  defaults: D;
  source: SwitchSource;
  /** Poll interval; default 60 000 ms, minimum 15 000 ms. */
  pollMs?: number;
  /** A rules document to start from (a bundled file, for a cold start without the network). */
  initial?: unknown;
  fetch?: typeof fetch;
}

export interface SwitchBackend<D extends Record<string, FlagValue>> {
  /** Resolves after the first load attempt, successful or not. Never rejects. */
  ready: Promise<void>;
  /**
   * Synchronous and local. Fail-safe: the last good rules, else `defaults`. Reads boolean flags
   * only: on a multivariate flag it answers the default (`false` when that is not a boolean).
   */
  isEnabled<K extends keyof D & string>(flag: K, key?: string): boolean;
  /**
   * The value of a flag, typed by `defaults`: a boolean for a boolean flag, the value of the
   * variant for a multivariate one. A value whose kind (boolean, string, number, array, object)
   * differs from the default's is replaced by the default. Same fail-safe rules as `isEnabled`.
   */
  get<K extends keyof D & string>(flag: K, key?: string): D[K];
  /** The commit of the rules in use, or undefined while only defaults answer. */
  revision(): string | undefined;
  /** Calls `fn` after each change of the rules. Returns the unsubscribe function. */
  subscribe(fn: () => void): () => void;
  /** Loads once now, skipping the wait. Never rejects. */
  refresh(): Promise<void>;
  /** Stops polling and cancels the request in flight. Idempotent. */
  close(): void;
}

function accepted(value: unknown, project: string, environment: string): RulesDocument | undefined {
  try {
    const rules = parseRules(value);
    return rules.project === project && rules.environment === environment ? rules : undefined;
  } catch {
    return undefined;
  }
}

type Kind = "boolean" | "string" | "number" | "array" | "object" | "null";

function kindOf(value: unknown): Kind {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value === "object" ? "object" : (typeof value as Kind);
}

export function createSwitchBackend<D extends Record<string, FlagValue>>(
  options: SwitchBackendOptions<D>,
): SwitchBackend<D> {
  const { project, environment, defaults, source } = options;
  if (!PROJECT_RE.test(project)) throw new Error(`switch backend: invalid project "${project}"`);
  if (!ENVIRONMENT_RE.test(environment) || environment === "description") {
    throw new Error(`switch backend: invalid environment "${environment}"`);
  }
  const requested = options.pollMs ?? DEFAULT_POLL_MS;
  if (!Number.isFinite(requested)) throw new Error("switch backend: pollMs must be a number");
  const pollMs = Math.max(MIN_POLL_MS, requested);
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));

  let rules = options.initial === undefined ? undefined : accepted(options.initial, project, environment);
  let etag: string | undefined;
  let failures = 0;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inflight: Promise<void> | undefined;
  let controller: AbortController | undefined;
  const listeners = new Set<() => void>();

  const notify = (): void => {
    for (const fn of [...listeners]) {
      try {
        fn();
      } catch {
        // a faulty listener must not stop the polling
      }
    }
  };

  const schedule = (delayMs: number): void => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), delayMs);
    // Do not keep a Node or Bun process alive just to poll.
    (timer as { unref?: () => void }).unref?.();
  };

  const backoff = (retryAfterMs: number | undefined): number => {
    failures += 1;
    return backoffDelay(failures, pollMs, retryAfterMs);
  };

  const load = async (): Promise<void> => {
    controller = new AbortController();
    const result = await source.load({ project, environment, etag, signal: controller.signal, fetch: doFetch });
    if (closed) return;
    if (result.kind === "notModified") {
      failures = 0;
      schedule(Math.max(pollMs, result.pollMs ?? 0));
      return;
    }
    if (result.kind === "ok") {
      let parsed: RulesDocument | undefined;
      try {
        parsed = accepted(JSON.parse(result.text), project, environment);
      } catch {
        parsed = undefined;
      }
      if (parsed) {
        failures = 0;
        etag = result.etag;
        const changed = rules === undefined || JSON.stringify(rules) !== JSON.stringify(parsed);
        rules = parsed;
        schedule(Math.max(pollMs, result.pollMs ?? 0));
        if (changed) notify();
        return;
      }
      // A document that fails validation is ignored; the validators are not kept, so the next poll refetches.
      etag = undefined;
      schedule(backoff(undefined));
      return;
    }
    schedule(backoff(result.retryAfterMs));
  };

  function refresh(): Promise<void> {
    if (closed) return Promise.resolve();
    clearTimeout(timer);
    inflight ??= load()
      .catch(() => {
        if (!closed) schedule(backoff(undefined));
      })
      .finally(() => {
        inflight = undefined;
      });
    return inflight;
  }

  const ready = refresh();

  return {
    ready,
    isEnabled(flag, key) {
      const state = rules?.flags[flag];
      if (state === undefined) {
        const fallback = defaults[flag];
        return typeof fallback === "boolean" ? fallback : false;
      }
      return isEnabledSync(flag, state, key);
    },
    get(flag, key) {
      const fallback = (Object.hasOwn(defaults, flag) ? defaults[flag] : false) as D[typeof flag];
      const bool = rules?.flags[flag];
      const variant = rules?.multivariate?.[flag];
      const value: FlagValue | undefined =
        bool !== undefined ? isEnabledSync(flag, bool, key) : variant !== undefined ? variantValueSync(flag, variant, key) : undefined;
      if (value === undefined) return fallback;
      return (kindOf(value) === kindOf(fallback) ? value : fallback) as D[typeof flag];
    },
    revision: () => rules?.revision,
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    refresh,
    close() {
      closed = true;
      clearTimeout(timer);
      controller?.abort();
      listeners.clear();
    },
  };
}
