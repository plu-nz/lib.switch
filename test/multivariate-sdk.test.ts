import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vectors from "./vectors.json" with { type: "json" };
import { createSwitchBackend, fromServer, type SwitchBackend } from "../src/backend/index.js";
import { createSwitchClient } from "../src/client/index.js";
import type { FlagValue, JsonObject, RulesDocument } from "../src/contract.js";
import { serializeRules } from "../src/rules.js";

const REV = "0123456789abcdef0123456789abcdef01234567";
const CLIENT_TOKEN = "swt_" + "A".repeat(43);
const SERVER_TOKEN = `sws_${"A".repeat(43)}`;
const mv = vectors.multivariateInstance;

function store() {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

function flagsFetch(body: unknown, etag = 'W/"x"') {
  return vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const inm = new Headers(init?.headers).get("If-None-Match");
    if (inm === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
    return new Response(JSON.stringify(body), { status: 200, headers: { ETag: etag } });
  });
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("client: typed values and kind matching", () => {
  const defaults = { on: false, layout: "v1", size: 10, config: { a: 0 } as { a: number }, list: [] as number[] };
  const body = { flags: { on: true, layout: "v2", size: 2.5, config: { a: 1 }, list: [1, 2] }, revision: REV };

  it("returns the server value when its kind matches the default's, with the type of the default", async () => {
    const sdk = createSwitchClient({ url: "https://s.example", token: CLIENT_TOKEN, defaults, storage: store(), fetch: flagsFetch(body) as never });
    await sdk.ready;
    const on: boolean = sdk.get("on");
    const layout: string = sdk.get("layout");
    const size: number = sdk.get("size");
    const config: { a: number } = sdk.get("config");
    const list: number[] = sdk.get("list");
    expect([on, layout, size, config, list]).toEqual([true, "v2", 2.5, { a: 1 }, [1, 2]]);
    sdk.close();
  });

  it("falls back to the default when the kind differs (boolean, string, number, array, object)", async () => {
    const wrong = { flags: { on: "yes", layout: 5, size: [1], config: [1], list: { a: 1 } }, revision: REV };
    const sdk = createSwitchClient({ url: "https://s.example", token: CLIENT_TOKEN, defaults, storage: store(), fetch: flagsFetch(wrong) as never });
    await sdk.ready;
    expect([sdk.get("on"), sdk.get("layout"), sdk.get("size"), sdk.get("config"), sdk.get("list")]).toEqual([false, "v1", 10, { a: 0 }, []]);
    sdk.close();
  });

  it("a boolean is not a number, and null is never a value", async () => {
    const odd = { flags: { size: true, layout: null, on: null }, revision: REV };
    const sdk = createSwitchClient({ url: "https://s.example", token: CLIENT_TOKEN, defaults, storage: store(), fetch: flagsFetch(odd) as never });
    await sdk.ready;
    expect([sdk.get("size"), sdk.get("layout"), sdk.get("on")]).toEqual([10, "v1", false]);
    sdk.close();
  });

  it("keeps every value in the cache, so a default added later resolves after a 304", async () => {
    const s = store();
    const first = createSwitchClient({ url: "https://s.example", token: CLIENT_TOKEN, defaults: { on: false }, storage: s, fetch: flagsFetch(body) as never });
    await first.ready;
    first.close();
    const later = createSwitchClient({
      url: "https://s.example",
      token: CLIENT_TOKEN,
      defaults: { on: false, layout: "v1", config: {} as JsonObject },
      storage: s,
      fetch: flagsFetch(body) as never,
    });
    expect(later.get("layout")).toBe("v2");
    await later.ready;
    expect(later.get("layout")).toBe("v2");
    expect(later.get("config")).toEqual({ a: 1 });
    later.close();
  });

  it("notifies when a non-boolean value changes, and not when it does not", async () => {
    let n = 0;
    const changing = vi.fn(async () => new Response(JSON.stringify({ flags: { layout: n++ === 0 ? "v2" : "v3" }, revision: REV }), { status: 200, headers: { ETag: `W/"${n}"` } }));
    const sdk = createSwitchClient({ url: "https://s.example", token: CLIENT_TOKEN, defaults: { layout: "v1" }, storage: store(), fetch: changing as never });
    const seen = vi.fn();
    sdk.subscribe(seen);
    await sdk.ready;
    expect(seen).toHaveBeenCalledTimes(1);
    await sdk.refresh();
    expect(seen).toHaveBeenCalledTimes(2);
    expect(sdk.get("layout")).toBe("v3");
    sdk.close();
  });

  it("a client without a token answers the defaults", () => {
    const sdk = createSwitchClient({ url: "https://s.example", defaults, storage: null });
    expect(sdk.get("layout")).toBe("v1");
    sdk.close();
  });
});

describe("backend: get", () => {
  const doc = JSON.parse(mv.rules.text) as RulesDocument;
  const defaults = { new_scanner: false, checkout_layout: "v1", batch_size: 1, layout_config: {} as JsonObject, missing: "d" };
  let open: SwitchBackend<typeof defaults>[] = [];
  afterEach(() => {
    for (const b of open) b.close();
    open = [];
  });

  function backend(rules: RulesDocument | undefined, extra: Record<string, FlagValue> = {}): SwitchBackend<typeof defaults> {
    const fetchRules = (async () =>
      rules ? new Response(serializeRules(rules), { status: 200, headers: { etag: '"e"' } }) : new Response("no", { status: 500 })) as typeof fetch;
    const b = createSwitchBackend({
      project: "stock",
      environment: "dev",
      defaults: { ...defaults, ...extra },
      source: fromServer({ url: "https://s.example", token: SERVER_TOKEN }),
      fetch: fetchRules,
    });
    open.push(b);
    return b;
  }

  it("evaluates multivariate flags locally for a key, as the vectors say", async () => {
    const b = backend(doc);
    await b.ready;
    expect(b.get("checkout_layout", mv.key)).toBe("v2");
    expect(["v1", "v2"]).toContain(b.get("checkout_layout", "someone-else"));
    expect(b.get("checkout_layout")).toBe("v1");
    expect(b.get("batch_size")).toBe(2.5);
    expect(b.get("layout_config")).toEqual({ a: true, b: [1, 2] });
    expect(b.get("new_scanner")).toBe(true);
  });

  it("answers the default for a flag the rules do not mention, and before any rules arrived", async () => {
    const b = backend(undefined);
    await b.ready;
    expect(b.get("checkout_layout", "k")).toBe("v1");
    expect(b.get("missing")).toBe("d");
    expect(b.revision()).toBeUndefined();
    const c = backend(doc);
    await c.ready;
    expect(c.get("missing")).toBe("d");
  });

  it("falls back to the default when the kind of the value differs", async () => {
    const b = backend(doc, { checkout_layout: 5 as never, new_scanner: "x" as never });
    await b.ready;
    expect(b.get("checkout_layout", mv.key)).toBe(5);
    expect(b.get("new_scanner")).toBe("x");
  });

  it("isEnabled keeps its meaning: boolean flags only, the default on a multivariate flag", async () => {
    const b = backend(doc);
    await b.ready;
    expect(b.isEnabled("new_scanner")).toBe(true);
    expect(b.isEnabled("checkout_layout", mv.key)).toBe(false);
    const withBool = backend(doc, { checkout_layout: true as never });
    await withBool.ready;
    expect(withBool.isEnabled("checkout_layout", mv.key)).toBe(true);
  });

  it("get on a boolean flag evaluates the rollout", async () => {
    const rollout: RulesDocument = { ...doc, flags: { new_scanner: { enabled: true, rollout: 50 } }, multivariate: undefined as never };
    delete (rollout as unknown as Record<string, unknown>)["multivariate"];
    const b = backend(rollout);
    await b.ready;
    expect(b.get("new_scanner")).toBe(false);
    expect(typeof b.get("new_scanner", "a")).toBe("boolean");
  });
});
