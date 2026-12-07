import {
  CACHE_STORAGE_NAME,
  DEFAULT_KEY_STORAGE_NAME,
  DEFAULT_POLL_MS,
  DEFAULT_URL,
  FLAGS_PATH,
  HEADER_KEY,
  KEY_RE,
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

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * Synchronous SHA-256 (lowercase hex). WebCrypto is async, but the cache must
 * be matched to the token before the first `get`, so the fingerprint uses this.
 */
function sha256HexSync(text: string): string {
  const data = new TextEncoder().encode(text);
  const padded = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((data.length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (data.length * 8) >>> 0);
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15] as number;
      const b = w[i - 2] as number;
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      w[i] = ((w[i - 16] as number) + s0 + (w[i - 7] as number) + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h as unknown as number[] as [
      number, number, number, number, number, number, number, number,
    ];
    for (let i = 0; i < 64; i++) {
      const t1 =
        (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + (SHA256_K[i] as number) + (w[i] as number)) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    const sum = [a, b, c, d, e, f, g, hh];
    for (let i = 0; i < 8; i++) h[i] = ((h[i] as number) + (sum[i] as number)) >>> 0;
  }
  return [...h].map((x) => x.toString(16).padStart(8, "0")).join("");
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
  const baseUrl = (options.url ?? DEFAULT_URL).replace(/\/+$/, "");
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

  /** Cache entries belong to one url and token: the fingerprint is the first 32 hex of SHA-256(url + "\n" + token). */
  const fingerprint = token ? sha256HexSync(`${baseUrl}\n${token}`).slice(0, 32) : "";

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
    const raw = read(store, CACHE_STORAGE_NAME);
    if (raw) {
      try {
        const cache = JSON.parse(raw) as Partial<SwitchCache>;
        if (
          cache &&
          typeof cache === "object" &&
          cache.fingerprint === fingerprint &&
          typeof cache.etag === "string"
        ) {
          overlay = booleans(cache.flags);
          etag = cache.etag;
          revision = typeof cache.revision === "string" ? cache.revision : "";
        }
      } catch {
        // corrupt cache: ignore
      }
    }
  }

  /** Resolved for every request; an error or an invalid value means no key for that request. */
  async function resolveKey(): Promise<string | undefined> {
    const valid = (v: unknown): string | undefined =>
      typeof v === "string" && KEY_RE.test(v) ? v : undefined;
    const k = options.key;
    if (typeof k === "string") return valid(k);
    if (typeof k === "function") {
      try {
        return valid(await k());
      } catch {
        return undefined;
      }
    }
    let id = read(store, DEFAULT_KEY_STORAGE_NAME);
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
      write(store, CACHE_STORAGE_NAME, "");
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
      write(store, CACHE_STORAGE_NAME, JSON.stringify({ fingerprint, etag, flags, revision }));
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
    if (unauthorized) return schedule(); // a rejected token is retried at the maximum backoff only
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
