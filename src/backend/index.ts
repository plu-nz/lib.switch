/**
 * Server-side SDK, exported as `@plunz/switch/backend`. It keeps a local copy of the rules of one
 * project and environment, refreshed by conditional polling, and answers `isEnabled` synchronously.
 * Runtime-neutral: Workers, Node, Bun and Deno (no Node APIs, no logging).
 */
import { ENVIRONMENT_RE, PROJECT_RE, type RulesDocument } from "../contract.js";
import { isEnabledSync } from "../rollout.js";
import { parseRules } from "../rules.js";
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
export const MAX_BACKOFF_MS = 5 * 60_000;

export interface SwitchBackendOptions<D extends Record<string, boolean>> {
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

export interface SwitchBackend<D extends Record<string, boolean>> {
  /** Resolves after the first load attempt, successful or not. Never rejects. */
  ready: Promise<void>;
  /** Synchronous and local. Fail-safe: the last good rules, else `defaults`. */
  isEnabled<K extends keyof D & string>(flag: K, key?: string): boolean;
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

export function createSwitchBackend<D extends Record<string, boolean>>(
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
    const exponential = Math.min(MAX_BACKOFF_MS, pollMs * 2 ** failures);
    const jitter = 0.8 + Math.random() * 0.4;
    if (retryAfterMs !== undefined) return Math.max(pollMs, retryAfterMs) + Math.random() * 1000;
    return Math.max(pollMs, exponential * jitter);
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
      if (state === undefined) return defaults[flag] ?? false;
      return isEnabledSync(flag, state, key);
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
