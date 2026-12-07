import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSwitchClient } from "../src/client/index.js";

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
  vi.useFakeTimers();
  doc = new Target();
  win = new Target();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", win);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createSwitchClient", () => {
  it("returns defaults before the first load", async () => {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch });
    expect(c.get("alpha")).toBe(false);
    expect(c.get("beta")).toBe(true);
    c.close();
  });

  it("hydrates from the cache and ignores unknown or non-boolean values", () => {
    const s = store({
      plunz_switch_cache: JSON.stringify({
        etag: 'W/"x"',
        flags: { alpha: true, beta: "no", gone: true },
        revision: "r",
      }),
    });
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: s, key: "k", fetch });
    expect(c.get("alpha")).toBe(true);
    expect(c.get("beta")).toBe(true);
    c.close();
  });

  it("sends If-None-Match with the cached etag and keeps values on 304", async () => {
    const s = store({
      plunz_switch_cache: JSON.stringify({ etag: 'W/"x"', flags: { alpha: true }, revision: "r" }),
    });
    const fetch = vi.fn(async () => new Response(null, { status: 304 }));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: s, key: "k", fetch });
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
    const c = createSwitchClient({ token: TOKEN, defaults, storage: s, key: "k", fetch });
    const sub = vi.fn();
    c.subscribe(sub);
    await c.ready;
    expect(c.get("alpha")).toBe(true);
    expect(sub).toHaveBeenCalledTimes(1);
    expect(JSON.parse(s.data.get("plunz_switch_cache")!)).toEqual({
      etag: 'W/"e1"',
      flags: { alpha: true },
      revision: "rev",
    });
    await c.refresh();
    expect(sub).toHaveBeenCalledTimes(1);
    c.close();
  });

  it("unsubscribe stops notifications", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({ alpha: true }));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch });
    const sub = vi.fn();
    c.subscribe(sub)();
    await c.ready;
    expect(sub).not.toHaveBeenCalled();
    c.close();
  });

  it("keeps the cache on network errors and backs off exponentially up to 5 minutes", async () => {
    const s = store({
      plunz_switch_cache: JSON.stringify({ etag: 'W/"x"', flags: { alpha: true }, revision: "r" }),
    });
    const fetch = vi.fn().mockRejectedValue(new Error("offline"));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: s, key: "k", fetch, pollMs: 1000 });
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

  it("stops polling and reverts to defaults on 401", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(reply({ alpha: true }))
      .mockResolvedValueOnce(new Response("{}", { status: 401 }));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
    const sub = vi.fn();
    c.subscribe(sub);
    await c.ready;
    expect(c.get("alpha")).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(c.get("alpha")).toBe(false);
    expect(sub).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(fetch).toHaveBeenCalledTimes(2);
    c.close();
  });

  it("generates the UUID once and reuses it", async () => {
    const s = store();
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c1 = createSwitchClient({ token: TOKEN, defaults, storage: s, fetch });
    await c1.ready;
    const id = s.data.get("plunz_switch_key")!;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    await c1.refresh();
    const c2 = createSwitchClient({ token: TOKEN, defaults, storage: s, fetch });
    await c2.ready;
    const keys = fetch.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).headers as Record<string, string>).map((h) => h["X-Switch-Key"]);
    expect(new Set(keys)).toEqual(new Set([id]));
    c1.close();
    c2.close();
  });

  it("supports string and async function keys", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const a = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "user-1", fetch });
    const b = createSwitchClient({ token: TOKEN, defaults, storage: null, key: async () => "user-2", fetch });
    await Promise.all([a.ready, b.ready]);
    const hs = fetch.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).headers as Record<string, string>);
    expect(hs.map((h) => h["X-Switch-Key"]).sort()).toEqual(["user-1", "user-2"]);
    a.close();
    b.close();
  });

  it("sends exactly the three allowed headers", async () => {
    const s = store({
      plunz_switch_cache: JSON.stringify({ etag: 'W/"x"', flags: {}, revision: "r" }),
    });
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 304 }));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: s, key: "k", fetch });
    await c.ready;
    const init = (fetch.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(Object.keys(init.headers as object).sort()).toEqual(["Authorization", "If-None-Match", "X-Switch-Key"]);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    c.close();
  });

  it("pauses polling while hidden and resumes when visible again", async () => {
    const fetch = vi.fn().mockImplementation(async () => reply({}));
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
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
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch });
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
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch, pollMs: 1000 });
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
    const c = createSwitchClient({ defaults, storage: null, fetch });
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
    const c = createSwitchClient({ token: TOKEN, defaults, storage: null, key: "k", fetch });
    await expect(c.ready).resolves.toBeUndefined();
    c.close();
  });
});
