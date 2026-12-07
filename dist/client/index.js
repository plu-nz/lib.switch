// src/contract.ts
var API_ORIGIN = "https://switch.plu.nz";
var FLAGS_PATH = "/v1/flags";
var HEADER_KEY = "X-Switch-Key";
var DEFAULT_URL = API_ORIGIN;
var DEFAULT_POLL_MS = 3e4;
var DEFAULT_KEY_STORAGE_NAME = "plunz_switch_key";
var CACHE_STORAGE_NAME = "plunz_switch_cache";

// src/client/index.ts
var DEBOUNCE_MS = 5e3;
var MAX_BACKOFF_MS = 3e5;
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
function sameFlags(a, b) {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => a[k] === b[k]);
}
function createSwitchClient(options) {
  const defaults = options.defaults;
  const baseUrl = (options.url ?? DEFAULT_URL).replace(/\/+$/, "");
  const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
  const token = options.token;
  const store = options.storage ?? (options.storage === null ? memoryStore() : defaultStore());
  const doFetch = options.fetch ?? ((...args) => globalThis.fetch(...args));
  let overlay = {};
  let etag = "";
  let revision = "";
  let failures = 0;
  let stopped = false;
  let closed = false;
  let timer;
  let lastRequestAt = -Infinity;
  let inflight;
  let keyPromise;
  const listeners = /* @__PURE__ */ new Set();
  function filter(raw) {
    const out = {};
    if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw)) {
        if (Object.hasOwn(defaults, k) && typeof v === "boolean") out[k] = v;
      }
    }
    return out;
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
    const raw = read(store, CACHE_STORAGE_NAME);
    if (raw) {
      try {
        const cache = JSON.parse(raw);
        if (cache && typeof cache === "object" && typeof cache.etag === "string") {
          overlay = filter(cache.flags);
          etag = cache.etag;
          revision = typeof cache.revision === "string" ? cache.revision : "";
        }
      } catch {
      }
    }
  }
  function resolveKey() {
    keyPromise ??= (async () => {
      const k = options.key;
      if (typeof k === "string") return k || void 0;
      if (typeof k === "function") {
        try {
          return await k() || void 0;
        } catch {
          return void 0;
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
  function visible() {
    const doc2 = globalThis.document;
    return !doc2 || doc2.visibilityState === "visible";
  }
  function schedule() {
    if (timer !== void 0) clearTimeout(timer);
    timer = void 0;
    if (closed || stopped || !token || !visible()) return;
    const delay = failures > 0 ? Math.min(pollMs * 2 ** failures, MAX_BACKOFF_MS) : pollMs;
    timer = setTimeout(() => {
      timer = void 0;
      void run();
    }, delay);
  }
  async function request() {
    const headers = { Authorization: `Bearer ${token}` };
    const key = await resolveKey();
    if (key) headers[HEADER_KEY] = key;
    if (etag) headers["If-None-Match"] = etag;
    let res;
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
      const body = await res.json();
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
  function run() {
    if (closed || stopped || !token) return Promise.resolve();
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
    if (closed || stopped || !token || !visible()) return;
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
      const v = overlay[k];
      return v === void 0 ? defaults[k] : v;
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
