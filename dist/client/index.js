// src/contract.ts
var KEY_RE = /^[\x21-\x7E]{1,128}$/;
var MAX_VARIANT_BYTES_PER_PROJECT = 256 * 1024;
var FLAGS_PATH = "/v1/flags";
var HEADER_KEY = "X-Switch-Key";
var DEFAULT_POLL_MS = 3e4;
var DEFAULT_KEY_STORAGE_NAME = "plunz_switch_key";
var CACHE_STORAGE_NAME = "plunz_switch_cache";

// src/client/sha256.ts
var SHA256_K = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
function sha256HexSync(text) {
  const data = new TextEncoder().encode(text);
  const padded = new Uint8Array(data.length + 9 + 63 >> 6 << 6);
  padded.set(data);
  padded[data.length] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(data.length * 8 / 2 ** 32));
  view.setUint32(padded.length - 4, data.length * 8 >>> 0);
  const h = new Uint32Array([
    1779033703,
    3144134277,
    1013904242,
    2773480762,
    1359893119,
    2600822924,
    528734635,
    1541459225
  ]);
  const w = new Uint32Array(64);
  const rotr = (x, n) => x >>> n | x << 32 - n;
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a2 = w[i - 15];
      const b2 = w[i - 2];
      const s0 = rotr(a2, 7) ^ rotr(a2, 18) ^ a2 >>> 3;
      const s1 = rotr(b2, 17) ^ rotr(b2, 19) ^ b2 >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + (e & f ^ ~e & g) + SHA256_K[i] + w[i] >>> 0;
      const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    const sum = [a, b, c, d, e, f, g, hh];
    for (let i = 0; i < 8; i++) h[i] = h[i] + sum[i] >>> 0;
  }
  return [...h].map((x) => x.toString(16).padStart(8, "0")).join("");
}

// src/client/index.ts
var DEBOUNCE_MS = 5e3;
var MAX_BACKOFF_MS = 3e5;
var KEY_TIMEOUT_MS = 5e3;
function memoryStore() {
  const data = /* @__PURE__ */ new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v)
  };
}
function defaultStore() {
  try {
    const ls = globalThis.localStorage;
    if (ls && typeof ls.getItem === "function" && typeof ls.setItem === "function") {
      ls.getItem(CACHE_STORAGE_NAME);
      return ls;
    }
  } catch {
  }
  return memoryStore();
}
function read(store, name) {
  try {
    return store.getItem(name);
  } catch {
    return null;
  }
}
function write(store, name, value) {
  try {
    store.setItem(name, value);
  } catch {
  }
}
function kindOf(value) {
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "string") return "string";
  if (typeof value === "number") return Number.isFinite(value) ? "number" : void 0;
  if (Array.isArray(value)) return "array";
  if (value !== null && typeof value === "object") return "object";
  return void 0;
}
function values(raw) {
  const out = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (kindOf(v) !== void 0) out[k] = v;
    }
  }
  return out;
}
function same(a, b) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
function createSwitchClient(options) {
  const defaults = options.defaults;
  if (typeof options.url !== "string" || options.url === "") {
    throw new TypeError("createSwitchClient: url is required (the origin of your Switch instance)");
  }
  const baseUrl = options.url.replace(/\/+$/, "");
  const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
  const token = options.token;
  const store = options.storage ?? (options.storage === null ? memoryStore() : defaultStore());
  const doFetch = options.fetch ?? ((...args) => globalThis.fetch(...args));
  let overlay = {};
  let etag = "";
  let revision = "";
  let failures = 0;
  let unauthorized = false;
  let closed = false;
  let timer;
  let lastRequestAt = -Infinity;
  let inflight;
  const listeners = /* @__PURE__ */ new Set();
  const fingerprint = token ? sha256HexSync(`${baseUrl}
${token}`).slice(0, 32) : "";
  const cacheName = `${CACHE_STORAGE_NAME}:${fingerprint}`;
  function resolved(flags, k) {
    const fallback = defaults[k];
    if (!Object.hasOwn(flags, k)) return fallback;
    const value = flags[k];
    return kindOf(value) === kindOf(fallback) ? value : fallback;
  }
  function differs(a, b) {
    return Object.keys(defaults).some((k) => !same(resolved(a, k), resolved(b, k)));
  }
  function notify() {
    for (const fn of [...listeners]) {
      try {
        fn();
      } catch {
      }
    }
  }
  if (token) {
    const raw = read(store, cacheName);
    if (raw) {
      try {
        const cache = JSON.parse(raw);
        if (cache && typeof cache === "object" && typeof cache.etag === "string") {
          overlay = values(cache.flags);
          etag = cache.etag;
          revision = typeof cache.revision === "string" ? cache.revision : "";
        }
      } catch {
      }
    }
  }
  async function resolveKey() {
    const valid = (v) => typeof v === "string" && KEY_RE.test(v) ? v : void 0;
    const k = options.key;
    if (typeof k === "string") return valid(k);
    if (typeof k === "function") {
      let timeout;
      try {
        const limit = new Promise((resolve) => {
          timeout = setTimeout(() => resolve(void 0), KEY_TIMEOUT_MS);
        });
        return valid(await Promise.race([Promise.resolve().then(k), limit]));
      } catch {
        return void 0;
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
  function visible() {
    const doc2 = globalThis.document;
    return !doc2 || doc2.visibilityState === "visible";
  }
  function schedule() {
    if (timer !== void 0) clearTimeout(timer);
    timer = void 0;
    if (closed || !token || !visible()) return;
    const base = unauthorized ? MAX_BACKOFF_MS : failures > 0 ? Math.min(pollMs * 2 ** failures, MAX_BACKOFF_MS) : pollMs;
    const delay = unauthorized || failures > 0 ? base * (0.8 + Math.random() * 0.4) : base;
    timer = setTimeout(() => {
      timer = void 0;
      void run();
    }, delay);
  }
  function discard(res) {
    try {
      void res.body?.cancel().catch(() => {
      });
    } catch {
    }
  }
  async function request() {
    const headers = { Authorization: `Bearer ${token}` };
    unauthorized = false;
    const key = await resolveKey();
    if (key) headers[HEADER_KEY] = key;
    if (etag) headers["If-None-Match"] = etag;
    let res;
    try {
      res = await doFetch(`${baseUrl}${FLAGS_PATH}`, {
        method: "GET",
        headers,
        credentials: "omit",
        referrerPolicy: "no-referrer"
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
      const body = await res.json();
      const flags = values(body.flags);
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
  function run() {
    if (closed || !token) return Promise.resolve();
    if (inflight) return inflight;
    lastRequestAt = Date.now();
    inflight = request().catch(() => {
      failures++;
    }).finally(() => {
      inflight = void 0;
      schedule();
    });
    return inflight;
  }
  function onWake() {
    if (closed || !token || !visible()) return;
    if (unauthorized) {
      if (timer === void 0) schedule();
      return;
    }
    if (Date.now() - lastRequestAt >= DEBOUNCE_MS) void run();
    else schedule();
  }
  function onVisibility() {
    if (visible()) onWake();
    else schedule();
  }
  const doc = globalThis.document;
  const win = globalThis.window;
  if (token) {
    doc?.addEventListener?.("visibilitychange", onVisibility);
    win?.addEventListener?.("focus", onWake);
  }
  const ready = token ? run() : Promise.resolve();
  return {
    get(k) {
      const name = k;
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
      if (timer !== void 0) clearTimeout(timer);
      timer = void 0;
      listeners.clear();
      doc?.removeEventListener?.("visibilitychange", onVisibility);
      win?.removeEventListener?.("focus", onWake);
    }
  };
}
export {
  createSwitchClient
};
