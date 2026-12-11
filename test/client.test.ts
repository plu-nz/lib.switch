import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createSwitchClient } from "../src/client/index.js";
import { sha256Hex } from "../src/rollout.js";

const TOKEN = "swt_" + "A".repeat(43);
const defaults = { alpha: false, beta: true };

function store(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

const URL_DEFAULT = "https://switch.plu.nz";

const PROD = "swt_" + "P".repeat(43);
const fingerprints = new Map<string, string>();

// WebCrypto does not settle under fake timers, so compute these up front.
// The documented fingerprint: first 32 hex of SHA-256(url + "\\n" + token).
beforeAll(async () => {
  for (const token of [TOKEN, PROD]) {
    fingerprints.set(token, (await sha256Hex(`${URL_DEFAULT}\n${token}`)).slice(0, 32));
  }
});

function fingerprint(token = TOKEN): string {
  return fingerprints.get(token) as string;
}

function cached(entry: Record<string, unknown>, token = TOKEN) {
  return store({
    [`plunz_switch_cache:${fingerprint(token)}`]: JSON.stringify(entry),
  });
}

function headersOf(fetch: { mock: { calls: unknown[][] } }, i: number): Record<string, string> {
  return ((fetch.mock.calls[i] as unknown[])[1] as RequestInit).headers as Record<string, string>;
}

function reply(flags: Record<string, unknown>, etag = 'W/"e1"') {
  return new Response(JSON.stringify({ flags, revision: "rev" }), {
    status: 200,
    headers: { ETag: etag },
  });
}

class Target {
  handlers = new Map<string, Set<() => void>>();
  visibilityState = "visible";
  addEventListener(t: string, fn: () => void) {
    if (!this.handlers.has(t)) this.handlers.set(t, new Set());
    this.handlers.get(t)!.add(fn);
  }
  removeEventListener(t: string, fn: () => void) {
    this.handlers.get(t)?.delete(fn);
  }
  emit(t: string) {
    for (const fn of [...(this.handlers.get(t) ?? [])]) fn();
  }
  count() {
    return [...this.handlers.values()].reduce((n, s) => n + s.size, 0);
  }
}

let doc: Target;
let win: Target;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  doc = new Target();
  win = new Target();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", win);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createSwitchClient", () => {
  it("throws a TypeError when url is missing or empty", () => {
    for (const url of [undefined, "", 42]) {
      expect(() =>
        createSwitchClient({ url: url as never, token: TOKEN, defaults, storage: null }),
      ).toThrow(/url is required/);
    }
  });

  it("returns defaults before the first load", async () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch });
    expect(c.get("alpha")).toBe(false);
    expect(c.get("beta")).toBe(true);
    c.close();
  });

  it("hydrates from the cache and ignores unknown or non-boolean values", async () => {
    const s = cached({
        etag: 'W/"x"',
        flags: { alpha: true, beta: "no", gone: true },
        revision: "r",
      });
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, key: "k", fetch });
    expect(c.get("alpha")).toBe(true);
    expect(c.get("beta")).toBe(true);
    c.close();
  });

  it("sends If-None-Match with the cached etag and keeps values on 304", async () => {
    const s = cached({ etag: 'W/"x"', flags: { alpha: true }, revision: "r" });
    const fetch = vi.fn(async () => new Response(null, { status: 304 }));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, key: "k", fetch });
    await c.ready;
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://switch.plu.nz/v1/flags");
    expect((init.headers as Record<string, string>)["If-None-Match"]).toBe('W/"x"');
    expect(c.get("alpha")).toBe(true);
    c.close();
  });

  it("updates on 200, persists the cache and notifies only on change", async () => {
    const s = store();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(reply({ alpha: true, extra: true }))
      .mockResolvedValueOnce(reply({ alpha: true }, 'W/"e2"'));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, key: "k", fetch });
    const sub = vi.fn();
    c.subscribe(sub);
    await c.ready;
    expect(c.get("alpha")).toBe(true);
    expect(sub).toHaveBeenCalledTimes(1);
    expect(JSON.parse(s.data.get(`plunz_switch_cache:${fingerprint()}`)!)).toEqual({
      etag: 'W/"e1"',
      flags: { alpha: true, extra: true },
      revision: "rev",
    });
    await c.refresh();
    expect(sub).toHaveBeenCalledTimes(1);
    c.close();
  });

  it("unsubscribe stops notifications", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({ alpha: true }));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch });
    const sub = vi.fn();
    c.subscribe(sub)();
    await c.ready;
    expect(sub).not.toHaveBeenCalled();
    c.close();
  });

  it("keeps the cache on network errors and backs off exponentially up to 5 minutes", async () => {
    const s = cached({ etag: 'W/"x"', flags: { alpha: true }, revision: "r" });
    vi.spyOn(Math, "random").mockReturnValue(0.5); // jitter factor 1
    const fetch = vi.fn().mockRejectedValue(new Error("offline"));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, key: "k", fetch, pollMs: 1000 });
    await c.ready;
    expect(c.get("alpha")).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3999);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(3);
    for (let i = 0; i < 6; i++) await vi.advanceTimersByTimeAsync(300_000);
    const n = fetch.mock.calls.length;
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetch.mock.calls.length).toBe(n + 1);
    c.close();
  });

  it("reverts to defaults on 401, drops the cache and retries at the maximum backoff", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // jitter factor 1
    const store1 = cached({ etag: 'W/"x"', flags: { alpha: true }, revision: "r" });
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(reply({ alpha: true }, 'W/"e9"'));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: store1, key: "k", fetch, pollMs: 1000 });
    const sub = vi.fn();
    c.subscribe(sub);
    expect(c.get("alpha")).toBe(true);
    await c.ready;
    expect(c.get("alpha")).toBe(false);
    expect(sub).toHaveBeenCalledTimes(1);
    expect(store1.data.get(`plunz_switch_cache:${fingerprint()}`)).toBe("");
    // not stopped: no request until the maximum backoff has passed
    await vi.advanceTimersByTimeAsync(299_999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(headersOf(fetch, 1)["If-None-Match"]).toBeUndefined();
    // a focus event does not shorten the wait after a 401
    win.emit("focus");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(289_999);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(c.get("alpha")).toBe(true);
    expect(sub).toHaveBeenCalledTimes(2);
    // recovered: normal polling resumes
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetch).toHaveBeenCalledTimes(4);
    c.close();
  });

  it("applies jitter to the retry after a 401", async () => {
    const delays: number[] = [];
    for (const r of [0, 1]) {
      vi.spyOn(Math, "random").mockReturnValue(r);
      const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 401 }));
      const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
      await c.ready;
      const start = Date.now();
      while (fetch.mock.calls.length === 1) await vi.advanceTimersByTimeAsync(1000);
      delays.push(Date.now() - start);
      c.close();
    }
    expect(delays[0]).toBe(240_000);
    expect(delays[1]).toBe(360_000);
  });

  it("generates the UUID once and reuses it", async () => {
    const s = store();
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c1 = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, fetch });
    await c1.ready;
    const id = s.data.get("plunz_switch_key")!;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    await c1.refresh();
    const c2 = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, fetch });
    await c2.ready;
    const keys = fetch.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).headers as Record<string, string>).map((h) => h["X-Switch-Key"]);
    expect(new Set(keys)).toEqual(new Set([id]));
    c1.close();
    c2.close();
  });

  it("supports string and async function keys", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const a = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "user-1", fetch });
    const b = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: async () => "user-2", fetch });
    await Promise.all([a.ready, b.ready]);
    const hs = fetch.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).headers as Record<string, string>);
    expect(hs.map((h) => h["X-Switch-Key"]).sort()).toEqual(["user-1", "user-2"]);
    a.close();
    b.close();
  });

  it("sends exactly the three allowed headers", async () => {
    const s = cached({ etag: 'W/"x"', flags: {}, revision: "r" });
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 304 }));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, key: "k", fetch });
    await c.ready;
    const init = (fetch.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(Object.keys(init.headers as object).sort()).toEqual(["Authorization", "If-None-Match", "X-Switch-Key"]);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    c.close();
  });

  it("pauses polling while hidden and resumes when visible again", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
    await c.ready;
    doc.visibilityState = "hidden";
    doc.emit("visibilitychange");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible";
    doc.emit("visibilitychange");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetch).toHaveBeenCalledTimes(3);
    c.close();
  });

  it("debounces focus refreshes to one request per 5 seconds", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch });
    await c.ready;
    win.emit("focus");
    win.emit("focus");
    await vi.advanceTimersByTimeAsync(4000);
    win.emit("focus");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    win.emit("focus");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    win.emit("focus");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    c.close();
  });

  it("close clears timers and listeners", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
    await c.ready;
    expect(doc.count() + win.count()).toBeGreaterThan(0);
    c.close();
    expect(doc.count() + win.count()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("never calls fetch without a token and ready resolves", async () => {
    const fetch = vi.fn();
    const c = createSwitchClient({ url: URL_DEFAULT, defaults, storage: null, fetch });
    await c.ready;
    await c.refresh();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetch).not.toHaveBeenCalled();
    expect(c.get("beta")).toBe(true);
    c.close();
  });

  it("ready never rejects and works without document or window", async () => {
    vi.unstubAllGlobals();
    vi.stubGlobal("document", undefined);
    vi.stubGlobal("window", undefined);
    const fetch = vi.fn().mockRejectedValue(new Error("boom"));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch });
    await expect(c.ready).resolves.toBeUndefined();
    c.close();
  });

  it("a new default is resolved from the cache after a 304", async () => {
    const s = store();
    const first = createSwitchClient({
      url: URL_DEFAULT,
      token: TOKEN,
      defaults: { alpha: false },
      storage: s,
      key: "k",
      fetch: vi.fn().mockResolvedValue(reply({ alpha: true, gamma: true })),
    });
    await first.ready;
    first.close();
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 304 }));
    const second = createSwitchClient({
      url: URL_DEFAULT,
      token: TOKEN,
      defaults: { alpha: false, gamma: false },
      storage: s,
      key: "k",
      fetch,
    });
    expect(second.get("gamma")).toBe(true);
    await second.ready;
    expect(headersOf(fetch, 0)["If-None-Match"]).toBe('W/"e1"');
    expect(second.get("gamma")).toBe(true);
    second.close();
  });

  it("does not notify when only a flag outside defaults changes", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(reply({ alpha: true, other: false }))
      .mockResolvedValueOnce(reply({ alpha: true, other: true }, 'W/"e2"'));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch });
    const sub = vi.fn();
    c.subscribe(sub);
    await c.ready;
    await c.refresh();
    expect(sub).toHaveBeenCalledTimes(1);
    c.close();
  });

  it("resolves the key on every request and picks up changes", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const values = ["user-1", "user-2", "user-3"];
    let i = 0;
    const c = createSwitchClient({
      url: URL_DEFAULT,
      token: TOKEN,
      defaults,
      storage: null,
      key: () => values[i++] as string,
      fetch,
    });
    await c.ready;
    await c.refresh();
    await c.refresh();
    expect([0, 1, 2].map((n) => headersOf(fetch, n)["X-Switch-Key"])).toEqual(values);
    c.close();
  });

  it("sends no key for a request whose key function fails, and recovers on the next", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const key = vi
      .fn()
      .mockRejectedValueOnce(new Error("not ready"))
      .mockImplementationOnce(() => {
        throw new Error("sync failure");
      })
      .mockResolvedValue("user-9");
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key, fetch });
    await c.ready;
    await c.refresh();
    await c.refresh();
    expect(headersOf(fetch, 0)["X-Switch-Key"]).toBeUndefined();
    expect(headersOf(fetch, 1)["X-Switch-Key"]).toBeUndefined();
    expect(headersOf(fetch, 2)["X-Switch-Key"]).toBe("user-9");
    expect(key).toHaveBeenCalledTimes(3);
    c.close();
  });

  it("accepts a synchronous key function", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: () => "sync-key", fetch });
    await c.ready;
    expect(headersOf(fetch, 0)["X-Switch-Key"]).toBe("sync-key");
    c.close();
  });

  it("sends no key when it is invalid", async () => {
    const bad = ["", "has space", "caf\u00e9", "x".repeat(129), "tab\there"];
    for (const value of bad) {
      for (const key of [value, async () => value]) {
        const fetch = vi.fn().mockImplementation(async () => reply({}));
        const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key, fetch });
        await c.ready;
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(headersOf(fetch, 0)["X-Switch-Key"]).toBeUndefined();
        c.close();
      }
    }
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "x".repeat(128), fetch });
    await c.ready;
    expect(headersOf(fetch, 0)["X-Switch-Key"]).toBe("x".repeat(128));
    c.close();
  });

  it("ignores a cache written for another token or url", async () => {
    const s = store();
    const prod = PROD;
    const dev = "swt_" + "D".repeat(43);
    const a = createSwitchClient({
      url: URL_DEFAULT,
      token: prod,
      defaults,
      storage: s,
      key: "k",
      fetch: vi.fn().mockResolvedValue(reply({ alpha: true })),
    });
    await a.ready;
    a.close();
    expect([...s.data.keys()]).toEqual([`plunz_switch_cache:${fingerprint(prod)}`]);
    expect(fingerprint(prod)).toMatch(/^[0-9a-f]{32}$/);

    const pending = vi.fn(() => new Promise<Response>(() => {}));
    const b = createSwitchClient({ url: URL_DEFAULT, token: dev, defaults, storage: s, key: "k", fetch: pending });
    expect(b.get("alpha")).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(headersOf(pending, 0)["If-None-Match"]).toBeUndefined();
    b.close();
    const c = createSwitchClient({
      token: prod,
      url: "https://other.example/",
      defaults,
      storage: s,
      key: "k",
      fetch: pending,
    });
    expect(c.get("alpha")).toBe(false);
    c.close();
    const d = createSwitchClient({ url: URL_DEFAULT, token: prod, defaults, storage: s, key: "k", fetch: pending });
    expect(d.get("alpha")).toBe(true);
    d.close();
  });

  it("ignores the old unscoped cache name", () => {
    const s = store({ plunz_switch_cache: JSON.stringify({ etag: "e", flags: { alpha: true }, revision: "r" }) });
    const c = createSwitchClient({
      url: URL_DEFAULT,
      token: TOKEN,
      defaults,
      storage: s,
      key: "k",
      fetch: vi.fn(() => new Promise<Response>(() => {})),
    });
    expect(c.get("alpha")).toBe(false);
    c.close();
  });

  it("two clients on one storage keep separate entries and a 401 clears only its own", async () => {
    const s = store();
    const dev = "swt_" + "D".repeat(43);
    const good = createSwitchClient({
      url: URL_DEFAULT,
      token: PROD,
      defaults,
      storage: s,
      key: "k",
      fetch: vi.fn().mockResolvedValue(reply({ alpha: true })),
    });
    const bad = createSwitchClient({
      url: URL_DEFAULT,
      token: dev,
      defaults,
      storage: s,
      key: "k",
      fetch: vi.fn().mockResolvedValue(new Response("{}", { status: 401 })),
    });
    await Promise.all([good.ready, bad.ready]);
    expect(JSON.parse(s.data.get(`plunz_switch_cache:${fingerprint(PROD)}`)!).flags).toEqual({ alpha: true });
    expect(s.data.size).toBe(2);
    expect(good.get("alpha")).toBe(true);
    good.close();
    bad.close();
  });

  it("a focus event partway through the 401 wait keeps the original retry time", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 401 }));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
    await c.ready;
    await vi.advanceTimersByTimeAsync(150_000);
    win.emit("focus");
    doc.emit("visibilitychange");
    await vi.advanceTimersByTimeAsync(149_999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    c.close();
  });

  it("a key function that never settles sends no key after 5 seconds", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const key = vi.fn(() => new Promise<string>(() => {}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key, fetch, pollMs: 1000 });
    await vi.advanceTimersByTimeAsync(4_999);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await c.ready;
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(headersOf(fetch, 0)["X-Switch-Key"]).toBeUndefined();
    const second = c.refresh();
    await vi.advanceTimersByTimeAsync(5_000);
    await second;
    expect(fetch).toHaveBeenCalledTimes(2);
    c.close();
  });

  it("regenerates a stored default key that is invalid", async () => {
    const s = store({ plunz_switch_key: "not a valid key" });
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: s, fetch });
    await c.ready;
    const id = headersOf(fetch, 0)["X-Switch-Key"];
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(s.data.get("plunz_switch_key")).toBe(id);
    c.close();
  });

  it("get ignores inherited properties", () => {
    const c = createSwitchClient({ url: URL_DEFAULT, defaults, storage: null });
    expect(c.get("constructor" as never)).toBe(false);
    expect(c.get("toString" as never)).toBe(false);
    expect(c.get("__proto__" as never)).toBe(false);
    c.close();
  });

  it("omits credentials and the referrer, and cancels non-200 bodies", async () => {
    const failing = new Response("oops", { status: 500 });
    const cancel = vi.spyOn(failing.body!, "cancel");
    const fetch = vi.fn().mockResolvedValue(failing);
    const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch });
    await c.ready;
    const init = (fetch.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.credentials).toBe("omit");
    expect(init.referrerPolicy).toBe("no-referrer");
    expect(cancel).toHaveBeenCalled();
    c.close();
  });

  it("adds up to 20% jitter to the backoff", async () => {
    const delays: number[] = [];
    for (const r of [0, 1]) {
      vi.spyOn(Math, "random").mockReturnValue(r);
      const fetch = vi.fn().mockRejectedValue(new Error("offline"));
      const c = createSwitchClient({ url: URL_DEFAULT, token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
      await c.ready;
      const start = Date.now();
      let n = fetch.mock.calls.length;
      while (fetch.mock.calls.length === n) await vi.advanceTimersByTimeAsync(10);
      delays.push(Date.now() - start);
      c.close();
    }
    expect(delays[0]).toBeGreaterThanOrEqual(1600);
    expect(delays[0]).toBeLessThan(1620);
    expect(delays[1]).toBeGreaterThanOrEqual(2400);
    expect(delays[1]).toBeLessThan(2420);
  });
});
