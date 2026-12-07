import {
  CACHE_STORAGE_NAME,
  DEFAULT_KEY_STORAGE_NAME,
  DEFAULT_POLL_MS,
  DEFAULT_URL,
  FLAGS_PATH,
  HEADER_KEY,
} from "../contract.js";
import type { SwitchCache, SwitchClient, SwitchClientOptions } from "../contract.js";

export type { SwitchCache, SwitchClient, SwitchClientOptions } from "../contract.js";

type Store = Pick<Storage, "getItem" | "setItem">;

const DEBOUNCE_MS = 5_000;
const MAX_BACKOFF_MS = 300_000;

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

function sameFlags(a: Record<string, boolean>, b: Record<string, boolean>): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => a[k] === b[k]);
}

export function createSwitchClient<D extends Record<string, boolean>>(
  options: SwitchClientOptions<D>,
): SwitchClient<D> {
  const defaults = options.defaults;
  const baseUrl = (options.url ?? DEFAULT_URL).replace(/\/+$/, "");
  const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
  const token = options.token;
  const store: Store = options.storage ?? (options.storage === null ? memoryStore() : defaultStore());
  const doFetch: typeof fetch = options.fetch ?? ((...args) => globalThis.fetch(...args));

  let overlay: Record<string, boolean> = {};
  let etag = "";
  let revision = "";
  let failures = 0;
  let stopped = false;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastRequestAt = -Infinity;
  let inflight: Promise<void> | undefined;
  let keyPromise: Promise<string | undefined> | undefined;
  const listeners = new Set<() => void>();

  function filter(raw: unknown): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (Object.hasOwn(defaults, k) && typeof v === "boolean") out[k] = v;
      }
    }
    return out;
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
    const raw = read(store, CACHE_STORAGE_NAME);
    if (raw) {
      try {
        const cache = JSON.parse(raw) as Partial<SwitchCache>;
        if (cache && typeof cache === "object" && typeof cache.etag === "string") {
          overlay = filter(cache.flags);
          etag = cache.etag;
          revision = typeof cache.revision === "string" ? cache.revision : "";
        }
      } catch {
        // corrupt cache: ignore
      }
    }
  }

  function resolveKey(): Promise<string | undefined> {
    keyPromise ??= (async () => {
      const k = options.key;
      if (typeof k === "string") return k || undefined;
      if (typeof k === "function") {
        try {
          return (await k()) || undefined;
        } catch {
          return undefined;
        }
      }
      let id = read(store, DEFAULT_KEY_STORAGE_NAME);
      if (!id) {
        id = globalThis.crypto.randomUUID();
        write(store, DEFAULT_KEY_STORAGE_NAME, id);
      }
      return id;
    })();
    return keyPromise;
  }

  function visible(): boolean {
    const doc = globalThis.document;
    return !doc || doc.visibilityState === "visible";
  }

  function schedule(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (closed || stopped || !token || !visible()) return;
    const delay = failures > 0 ? Math.min(pollMs * 2 ** failures, MAX_BACKOFF_MS) : pollMs;
    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, delay);
  }

  async function request(): Promise<void> {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    const key = await resolveKey();
    if (key) headers[HEADER_KEY] = key;
    if (etag) headers["If-None-Match"] = etag;
    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${FLAGS_PATH}`, { method: "GET", headers });
    } catch {
      failures++;
      return;
    }
    if (closed) return;
    if (res.status === 304) {
      failures = 0;
      return;
    }
    if (res.status === 401) {
      stopped = true;
      const changed = Object.keys(overlay).length > 0;
      overlay = {};
      etag = "";
      revision = "";
      write(store, CACHE_STORAGE_NAME, "");
      if (changed) notify();
      return;
    }
    if (res.status !== 200) {
      failures++;
      return;
    }
    try {
      const body = (await res.json()) as { flags?: unknown; revision?: unknown };
      const flags = filter(body.flags);
      const newEtag = res.headers.get("ETag") ?? "";
      const newRevision = typeof body.revision === "string" ? body.revision : "";
      const changed = !sameFlags(overlay, flags);
      overlay = flags;
      etag = newEtag;
      revision = newRevision;
      write(store, CACHE_STORAGE_NAME, JSON.stringify({ etag, flags, revision }));
      failures = 0;
      if (changed) notify();
    } catch {
      failures++;
    }
  }

  function run(): Promise<void> {
    if (closed || stopped || !token) return Promise.resolve();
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
    if (closed || stopped || !token || !visible()) return;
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
      const v = overlay[k as string];
      return v === undefined ? (defaults[k] as boolean) : v;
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
