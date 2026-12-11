import {
  CACHE_STORAGE_NAME,
  DEFAULT_KEY_STORAGE_NAME,
  DEFAULT_POLL_MS,
  FLAGS_PATH,
  HEADER_KEY,
  KEY_RE,
} from "../contract.js";
import { sha256HexSync } from "./sha256.js";
import type { SwitchCache, SwitchClient, SwitchClientOptions } from "../contract.js";

export type { SwitchCache, SwitchClient, SwitchClientOptions } from "../contract.js";

type Store = Pick<Storage, "getItem" | "setItem">;

const DEBOUNCE_MS = 5_000;
const MAX_BACKOFF_MS = 300_000;
const KEY_TIMEOUT_MS = 5_000;

function memoryStore(): Store {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

function defaultStore(): Store {
  try {
    const ls = globalThis.localStorage;
    if (ls && typeof ls.getItem === "function" && typeof ls.setItem === "function") {
      ls.getItem(CACHE_STORAGE_NAME);
      return ls;
    }
  } catch {
    // unavailable or blocked: fall through to memory
  }
  return memoryStore();
}

function read(store: Store, name: string): string | null {
  try {
    return store.getItem(name);
  } catch {
    return null;
  }
}

function write(store: Store, name: string, value: string): void {
  try {
    store.setItem(name, value);
  } catch {
    // quota or privacy mode: ignore
  }
}

/** Every boolean the server sent; filtering by `defaults` happens only in `get`. */
function booleans(raw: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === "boolean") out[k] = v;
    }
  }
  return out;
}

export function createSwitchClient<D extends Record<string, boolean>>(
  options: SwitchClientOptions<D>,
): SwitchClient<D> {
  const defaults = options.defaults;
  if (typeof options.url !== "string" || options.url === "") {
    throw new TypeError("createSwitchClient: url is required (the origin of your Switch instance)");
  }
  const baseUrl = options.url.replace(/\/+$/, "");
  const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
  const token = options.token;
  const store: Store = options.storage ?? (options.storage === null ? memoryStore() : defaultStore());
  const doFetch: typeof fetch = options.fetch ?? ((...args) => globalThis.fetch(...args));

  let overlay: Record<string, boolean> = {};
  let etag = "";
  let revision = "";
  let failures = 0;
  let unauthorized = false;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastRequestAt = -Infinity;
  let inflight: Promise<void> | undefined;
  const listeners = new Set<() => void>();

  /** The cache entry belongs to one url and token: its storage name ends with the first 32 hex of SHA-256(url + "\n" + token). */
  const fingerprint = token ? sha256HexSync(`${baseUrl}\n${token}`).slice(0, 32) : "";
  const cacheName = `${CACHE_STORAGE_NAME}:${fingerprint}`;

  function resolved(flags: Record<string, boolean>, k: string): boolean {
    return Object.hasOwn(flags, k) ? (flags[k] as boolean) : (defaults[k] as boolean);
  }

  /** True when any flag listed in `defaults` resolves differently. */
  function differs(a: Record<string, boolean>, b: Record<string, boolean>): boolean {
    return Object.keys(defaults).some((k) => resolved(a, k) !== resolved(b, k));
  }

  function notify(): void {
    for (const fn of [...listeners]) {
      try {
        fn();
      } catch {
        // a faulty subscriber must not break the others
      }
    }
  }

  if (token) {
    const raw = read(store, cacheName);
    if (raw) {
      try {
        const cache = JSON.parse(raw) as Partial<SwitchCache>;
        if (cache && typeof cache === "object" && typeof cache.etag === "string") {
          overlay = booleans(cache.flags);
          etag = cache.etag;
          revision = typeof cache.revision === "string" ? cache.revision : "";
        }
      } catch {
        // corrupt cache: ignore
      }
    }
  }

  /** Resolved for every request; an error, a timeout or an invalid value means no key for that request. */
  async function resolveKey(): Promise<string | undefined> {
    const valid = (v: unknown): string | undefined =>
      typeof v === "string" && KEY_RE.test(v) ? v : undefined;
    const k = options.key;
    if (typeof k === "string") return valid(k);
    if (typeof k === "function") {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        const limit = new Promise<undefined>((resolve) => {
          timeout = setTimeout(() => resolve(undefined), KEY_TIMEOUT_MS);
        });
        return valid(await Promise.race([Promise.resolve().then(k), limit]));
      } catch {
        return undefined;
      } finally {
        clearTimeout(timeout);
      }
    }
    let id = valid(read(store, DEFAULT_KEY_STORAGE_NAME));
    if (!id) {
      id = globalThis.crypto.randomUUID();
      write(store, DEFAULT_KEY_STORAGE_NAME, id);
    }
    return valid(id);
  }

  function visible(): boolean {
    const doc = globalThis.document;
    return !doc || doc.visibilityState === "visible";
  }

  function schedule(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (closed || !token || !visible()) return;
    const base = unauthorized
      ? MAX_BACKOFF_MS
      : failures > 0
        ? Math.min(pollMs * 2 ** failures, MAX_BACKOFF_MS)
        : pollMs;
    const delay = unauthorized || failures > 0 ? base * (0.8 + Math.random() * 0.4) : base;
    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, delay);
  }

  function discard(res: Response): void {
    try {
      void res.body?.cancel().catch(() => {});
    } catch {
      // body already locked or unavailable
    }
  }

  async function request(): Promise<void> {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    unauthorized = false;
    const key = await resolveKey();
    if (key) headers[HEADER_KEY] = key;
    if (etag) headers["If-None-Match"] = etag;
    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${FLAGS_PATH}`, {
        method: "GET",
        headers,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
    } catch {
      failures++;
      return;
    }
    if (closed) {
      discard(res);
      return;
    }
    if (res.status === 304) {
      failures = 0;
      return;
    }
    if (res.status === 401) {
      discard(res);
      unauthorized = true;
      const changed = differs(overlay, {});
      overlay = {};
      etag = "";
      revision = "";
      write(store, cacheName, "");
      if (changed) notify();
      return;
    }
    if (res.status !== 200) {
      discard(res);
      failures++;
      return;
    }
    try {
      const body = (await res.json()) as { flags?: unknown; revision?: unknown };
      const flags = booleans(body.flags);
      const newEtag = res.headers.get("ETag") ?? "";
      const newRevision = typeof body.revision === "string" ? body.revision : "";
      const changed = differs(overlay, flags);
      overlay = flags;
      etag = newEtag;
      revision = newRevision;
      write(store, cacheName, JSON.stringify({ etag, flags, revision }));
      failures = 0;
      if (changed) notify();
    } catch {
      failures++;
    }
  }

  function run(): Promise<void> {
    if (closed || !token) return Promise.resolve();
    if (inflight) return inflight;
    lastRequestAt = Date.now();
    inflight = request()
      .catch(() => {
        failures++;
      })
      .finally(() => {
        inflight = undefined;
        schedule();
      });
    return inflight;
  }

  function onWake(): void {
    if (closed || !token || !visible()) return;
    if (unauthorized) {
      // A rejected token is retried at the maximum backoff only; never restart that wait.
      if (timer === undefined) schedule();
      return;
    }
    if (Date.now() - lastRequestAt >= DEBOUNCE_MS) void run();
    else schedule();
  }

  function onVisibility(): void {
    if (visible()) onWake();
    else schedule();
  }

  const doc = globalThis.document;
  const win = globalThis.window;
  if (token) {
    doc?.addEventListener?.("visibilitychange", onVisibility);
    win?.addEventListener?.("focus", onWake);
  }

  const ready: Promise<void> = token ? run() : Promise.resolve();

  return {
    get(k) {
      const name = k as string;
      if (!Object.hasOwn(defaults, name)) return false;
      return resolved(overlay, name);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    ready,
    refresh: () => run(),
    close() {
      closed = true;
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      listeners.clear();
      doc?.removeEventListener?.("visibilitychange", onVisibility);
      win?.removeEventListener?.("focus", onWake);
    },
  };
}
