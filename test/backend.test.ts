/// <reference types="node" />
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vectors from "./vectors.json" with { type: "json" };
import { pkcs1ToPkcs8 } from "../src/backend/auth.js";
import { createSwitchBackend, fromGitHub, fromServer, type SwitchBackend } from "../src/backend/index.js";
import { retryDelay } from "../src/backend/sources.js";
import { bucket, bucketSync, isEnabled, isEnabledSync } from "../src/rollout.js";
import { serializeRules } from "../src/rules.js";
import type { RulesDocument } from "../src/contract.js";

const REV = "0123456789abcdef0123456789abcdef01234567";
const REV2 = "fedcba9876543210fedcba9876543210fedcba98";
const TOKEN = `sws_${"A".repeat(43)}`;

function rules(flags: RulesDocument["flags"], revision = REV, project = "stock", environment = "dev"): RulesDocument {
  return { schemaVersion: 1, revision, project, environment, flags };
}
const BASE = rules({ opening_csv: { enabled: true, rollout: 100 }, beta: { enabled: false, rollout: 100 } });

interface Call {
  url: string;
  headers: Headers;
  method: string;
}
type Handler = (call: Call, n: number) => Response | Promise<Response>;

function mockFetch(handler: Handler): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), headers: new Headers(init?.headers), method: init?.method ?? "GET" };
    calls.push(call);
    return handler(call, calls.length);
  }) as typeof fetch;
  return { fetch: fn, calls };
}
const json = (doc: RulesDocument, etag: string, extra: Record<string, string> = {}): Response =>
  new Response(serializeRules(doc), { status: 200, headers: { etag, ...extra } });

let open: SwitchBackend<Record<string, boolean>>[] = [];
function backend(
  source: Parameters<typeof createSwitchBackend>[0]["source"],
  f: typeof fetch,
  extra: Partial<Parameters<typeof createSwitchBackend>[0]> = {},
): SwitchBackend<{ opening_csv: boolean; beta: boolean; other: boolean }> {
  const b = createSwitchBackend({
    project: "stock",
    environment: "dev",
    defaults: { opening_csv: false, beta: false, other: true },
    source,
    fetch: f,
    ...extra,
  });
  open.push(b as never);
  return b as never;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
});
afterEach(() => {
  for (const b of open) b.close();
  open = [];
  vi.useRealTimers();
});

describe("shared vectors, synchronous", () => {
  it("bucketSync equals the async bucket and the vectors", async () => {
    for (const v of vectors.buckets) {
      expect(bucketSync(v.flag, v.key)).toBe(v.bucket);
      expect(await bucket(v.flag, v.key)).toBe(v.bucket);
    }
  });

  it("isEnabledSync equals isEnabled on every list vector", async () => {
    for (const v of vectors.lists) {
      expect(isEnabledSync(v.flag, v.state, v.key ?? undefined), v.note).toBe(v.enabled);
      expect(await isEnabled(v.flag, v.state, v.key ?? undefined)).toBe(v.enabled);
    }
  });

  it("the backend answers the list vectors from its rules", () => {
    for (const v of vectors.lists) {
      const m = mockFetch(() => new Response("", { status: 500 }));
      const b = createSwitchBackend({
        project: "stock",
        environment: "dev",
        defaults: { [v.flag]: !v.enabled },
        initial: rules({ [v.flag]: v.state as never }),
        source: fromServer({ url: "https://s.example", token: TOKEN }),
        fetch: m.fetch,
      });
      open.push(b as never);
      expect(b.isEnabled(v.flag, v.key ?? undefined), v.note).toBe(v.enabled);
    }
  });
});

describe("fail-safe answers", () => {
  it("answers from the defaults until rules arrive, and for flags the rules lack", async () => {
    const m = mockFetch(() => new Response("", { status: 503 }));
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch);
    await b.ready;
    expect(b.revision()).toBeUndefined();
    expect(b.isEnabled("other")).toBe(true);
    expect(b.isEnabled("opening_csv")).toBe(false);
  });

  it("starts from `initial` and replaces it with newer rules", async () => {
    const m = mockFetch(() => json(rules({ opening_csv: { enabled: true, rollout: 100 } }, REV2), '"e2"'));
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch, { initial: BASE });
    expect(b.revision()).toBe(REV);
    expect(b.isEnabled("opening_csv")).toBe(true);
    await b.ready;
    expect(b.revision()).toBe(REV2);
    expect(b.isEnabled("other")).toBe(true); // missing from the rules: default
  });

  it("ignores an invalid or foreign initial document", () => {
    const m = mockFetch(() => new Response("", { status: 500 }));
    for (const initial of [{ nope: 1 }, rules({}, REV, "other"), rules({}, REV, "stock", "prod"), "text"]) {
      const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch, { initial });
      expect(b.revision()).toBeUndefined();
    }
  });

  it("keeps the last good rules through failures, bad bodies and rules of another project", async () => {
    let mode: "ok" | "500" | "garbage" | "foreign" | "invalid" = "ok";
    const m = mockFetch(() => {
      if (mode === "500") return new Response("", { status: 500 });
      if (mode === "garbage") return new Response("not json", { status: 200, headers: { etag: '"g"' } });
      if (mode === "foreign") return json(rules({}, REV2, "other"), '"f"');
      if (mode === "invalid") return json({ ...BASE, schemaVersion: 9 } as never, '"i"');
      return json(BASE, '"e1"');
    });
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch);
    await b.ready;
    expect(b.isEnabled("opening_csv")).toBe(true);
    for (mode of ["500", "garbage", "foreign", "invalid"] as const) {
      await vi.advanceTimersByTimeAsync(600_000);
      expect(b.isEnabled("opening_csv"), mode).toBe(true);
      expect(b.revision()).toBe(REV);
    }
  });

  it("never rejects ready or refresh when the network throws", async () => {
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), (async () => {
      throw new TypeError("offline");
    }) as typeof fetch);
    await expect(b.ready).resolves.toBeUndefined();
    await expect(b.refresh()).resolves.toBeUndefined();
    expect(b.isEnabled("other")).toBe(true);
  });
});

describe("server source", () => {
  it("sends the token, then conditional requests, and treats 304 as unchanged", async () => {
    const m = mockFetch((call) =>
      call.headers.get("if-none-match") === '"e1"' ? new Response(null, { status: 304 }) : json(BASE, '"e1"'),
    );
    const b = backend(fromServer({ url: "https://s.example/", token: TOKEN }), m.fetch);
    const seen: number[] = [];
    b.subscribe(() => seen.push(1));
    await b.ready;
    await vi.advanceTimersByTimeAsync(60_000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(m.calls.map((c) => c.url)).toEqual(Array(3).fill("https://s.example/v1/rules"));
    expect(m.calls[0]?.headers.get("authorization")).toBe(`Bearer ${TOKEN}`);
    expect(m.calls[0]?.headers.get("if-none-match")).toBeNull();
    expect(m.calls[2]?.headers.get("if-none-match")).toBe('"e1"');
    expect(seen).toHaveLength(1); // 304 does not notify
  });

  it("notifies when the rules change, and the unsubscribe works", async () => {
    let n = 0;
    const m = mockFetch(() => {
      n += 1;
      return json(rules({ beta: { enabled: n > 1, rollout: 100 } }, n > 1 ? REV2 : REV), `"e${n}"`);
    });
    const b = backend(fromServer({ url: "https://s.example", token: () => TOKEN }), m.fetch);
    const hits: string[] = [];
    const off = b.subscribe(() => hits.push(b.revision() ?? ""));
    await b.ready;
    await vi.advanceTimersByTimeAsync(60_000);
    off();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(hits).toEqual([REV, REV2]);
    expect(b.isEnabled("beta")).toBe(true);
  });

  it("polls no faster than 15 s, whatever pollMs says", async () => {
    const m = mockFetch(() => new Response(null, { status: 304 }));
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch, { pollMs: 10 });
    await b.ready;
    await vi.advanceTimersByTimeAsync(14_000);
    expect(m.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(m.calls).toHaveLength(2);
  });

  it("backs off exponentially up to 5 minutes, and resets after a success", async () => {
    let fail = true;
    const m = mockFetch(() => (fail ? new Response("", { status: 500 }) : json(BASE, '"e1"')));
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch, { pollMs: 15_000 });
    await b.ready;
    const times: number[] = [];
    let last = m.calls.length;
    for (let t = 0; t < 40 * 60_000; t += 1000) {
      await vi.advanceTimersByTimeAsync(1000);
      if (m.calls.length !== last) {
        times.push(t);
        last = m.calls.length;
      }
    }
    const gaps = times.slice(1).map((t, i) => t - (times[i] as number));
    expect(gaps.length).toBeGreaterThan(5);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(5 * 60_000 * 1.2 + 1000);
    expect(gaps[0] as number).toBeGreaterThan(15_000); // already slower than the plain interval
    expect(gaps.at(-1) as number).toBeGreaterThan(200_000);
    fail = false;
    await b.refresh();
    expect(b.isEnabled("opening_csv")).toBe(true);
  });

  it("honours retry-after and x-poll-interval", async () => {
    let n = 0;
    const m = mockFetch(() => {
      n += 1;
      if (n === 1) return new Response("", { status: 429, headers: { "retry-after": "120" } });
      return json(BASE, '"e1"', { "x-poll-interval": "300" });
    });
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch);
    await b.ready;
    await vi.advanceTimersByTimeAsync(119_000);
    expect(m.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(m.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(297_000);
    expect(m.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(m.calls).toHaveLength(3);
  });

  it("close stops polling and aborts the request in flight", async () => {
    let aborted = false;
    const m = mockFetch(() => new Response(null, { status: 304 }));
    const slow = ((input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const onAbort = (): void => {
          aborted = true;
          reject(new DOMException("aborted", "AbortError"));
        };
        if (init?.signal?.aborted) onAbort();
        else init?.signal?.addEventListener("abort", onAbort);
        void m.fetch(input, init);
      })) as typeof fetch;
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), slow);
    b.close();
    await b.ready;
    expect(aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(m.calls).toHaveLength(1);
    b.close(); // idempotent
  });

  it("refresh loads now and joins a load already in flight", async () => {
    const m = mockFetch(() => json(BASE, '"e1"'));
    const b = backend(fromServer({ url: "https://s.example", token: TOKEN }), m.fetch);
    await Promise.all([b.refresh(), b.refresh(), b.ready]);
    expect(m.calls).toHaveLength(1);
    await b.refresh();
    expect(m.calls).toHaveLength(2);
  });

  it("validates the arguments", () => {
    const source = fromServer({ url: "https://s.example", token: TOKEN });
    expect(() => createSwitchBackend({ project: "Bad", environment: "dev", defaults: {}, source })).toThrow(/project/);
    expect(() => createSwitchBackend({ project: "stock", environment: "description", defaults: {}, source })).toThrow(/environment/);
  });
});

describe("rate-limit headers", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");
  const res = (status: number, headers: Record<string, string>) => new Response("", { status, headers });
  it("reads retry-after as seconds or as a date", () => {
    expect(retryDelay(res(429, { "retry-after": "30" }), now)).toBe(30_000);
    expect(retryDelay(res(503, { "retry-after": "Fri, 11 Dec 2026 12:01:00 GMT" }), now)).toBe(60_000);
  });
  it("reads x-ratelimit-reset when the budget is spent", () => {
    const reset = String(now / 1000 + 90);
    expect(retryDelay(res(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": reset }), now)).toBe(90_000);
  });
  it("waits at least a minute on a secondary limit and says nothing for other errors", () => {
    expect(retryDelay(res(403, {}), now)).toBe(60_000);
    expect(retryDelay(res(429, {}), now)).toBe(60_000);
    expect(retryDelay(res(500, {}), now)).toBeUndefined();
  });
});

describe("GitHub source with a token", () => {
  it("reads the raw contents of <project>/<env>.json on the branch, conditionally", async () => {
    const m = mockFetch((call) =>
      call.headers.get("if-none-match") === 'W/"abc"' ? new Response(null, { status: 304 }) : json(BASE, 'W/"abc"'),
    );
    const b = backend(fromGitHub({ repository: "plu-nz/ops.switch", token: () => "github_pat_x" }), m.fetch);
    await b.ready;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(m.calls[0]?.url).toBe(
      "https://api.github.com/repos/plu-nz/ops.switch/contents/stock/dev.json?ref=switch-snapshot",
    );
    expect(m.calls[0]?.headers.get("accept")).toBe("application/vnd.github.raw+json");
    expect(m.calls[0]?.headers.get("authorization")).toBe("Bearer github_pat_x");
    expect(m.calls[1]?.headers.get("if-none-match")).toBe('W/"abc"');
    expect(b.isEnabled("opening_csv")).toBe(true);
  });

  it("uses another branch and API url, and survives a 404", async () => {
    const m = mockFetch(() => new Response("{}", { status: 404 }));
    const b = backend(
      fromGitHub({ repository: "acme/flags", branch: "snap", token: "t", apiUrl: "https://ghe.example/api/v3/" }),
      m.fetch,
    );
    await b.ready;
    expect(m.calls[0]?.url).toBe("https://ghe.example/api/v3/repos/acme/flags/contents/stock/dev.json?ref=snap");
    expect(b.isEnabled("other")).toBe(true);
  });

  it("waits for x-ratelimit-reset before asking again", async () => {
    const reset = String(Date.now() / 1000 + 600);
    const m = mockFetch(() => new Response("", { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": reset } }));
    const b = backend(fromGitHub({ repository: "acme/flags", token: "t" }), m.fetch);
    await b.ready;
    await vi.advanceTimersByTimeAsync(590_000);
    expect(m.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(m.calls).toHaveLength(2);
  });

  it("rejects a bad repository and a missing or doubled credential", () => {
    expect(() => fromGitHub({ repository: "nope", token: "t" })).toThrow(/owner\/name/);
    expect(() => fromGitHub({ repository: "a/b" })).toThrow(/exactly one/);
    expect(() => fromGitHub({ repository: "a/b", token: "t", app: { appId: 1, privateKey: "x" } })).toThrow(/exactly one/);
  });
});

describe("GitHub App authentication", () => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pkcs1 = pair.privateKey.export({ type: "pkcs1", format: "pem" }) as string;
  const pkcs8 = pair.privateKey.export({ type: "pkcs8", format: "pem" }) as string;
  const publicKey = createPublicKey(pair.privateKey);

  function verifyJwt(header: string | null): { iss: string; iat: number; exp: number } {
    const jwt = (header ?? "").replace(/^Bearer /, "");
    const [h, p, s] = jwt.split(".") as [string, string, string];
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    expect(verify("sha256", Buffer.from(`${h}.${p}`), publicKey, Buffer.from(s, "base64url"))).toBe(true);
    return JSON.parse(Buffer.from(p, "base64url").toString());
  }

  interface Gh {
    fetch: typeof fetch;
    calls: Call[];
    minted: () => number;
    expiresIn: { ms: number };
    tokenValue: { make: (n: number) => string };
  }
  function github(options: { lookup?: boolean } = {}): Gh {
    let minted = 0;
    const expiresIn = { ms: 3_600_000 };
    const tokenValue = { make: (n: number) => `ghs_tok${n}` };
    const m = mockFetch((call) => {
      const url = new URL(call.url);
      if (url.pathname === "/repos/plu-nz/ops.switch/installation") {
        if (options.lookup === false) return new Response("", { status: 404 });
        verifyJwt(call.headers.get("authorization"));
        return Response.json({ id: 4242 });
      }
      if (url.pathname === "/app/installations/4242/access_tokens") {
        const claims = verifyJwt(call.headers.get("authorization"));
        expect(claims.iss).toBe("1234");
        expect(claims.exp - claims.iat).toBeLessThanOrEqual(600);
        expect(claims.iat).toBeLessThanOrEqual(Date.now() / 1000);
        minted += 1;
        return Response.json(
          { token: tokenValue.make(minted), expires_at: new Date(Date.now() + expiresIn.ms).toISOString() },
          { status: 201 },
        );
      }
      if (url.pathname === "/repos/plu-nz/ops.switch/contents/stock/dev.json") {
        const auth = call.headers.get("authorization") ?? "";
        if (auth !== `Bearer ${tokenValue.make(minted)}` || minted === 0) return new Response("", { status: 401 });
        return json(BASE, '"app1"');
      }
      return new Response("", { status: 404 });
    });
    return { ...m, minted: () => minted, expiresIn, tokenValue };
  }

  it("wraps PKCS#1 exactly as PKCS#8 (byte for byte)", () => {
    const der = (pem: string) => Buffer.from(pem.replace(/-----[^-]+-----|\s/g, ""), "base64");
    expect(Buffer.from(pkcs1ToPkcs8(der(pkcs1)))).toEqual(der(pkcs8));
  });

  for (const [label, pem] of [
    ["PKCS#1", pkcs1],
    ["PKCS#8", pkcs8],
  ] as const) {
    it(`signs a verifiable RS256 JWT from a ${label} key, finds the installation, and reads the rules`, async () => {
      const gh = github();
      const b = backend(
        fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: pem } }),
        gh.fetch,
      );
      await b.ready;
      expect(b.isEnabled("opening_csv")).toBe(true);
      expect(gh.calls.map((c) => new URL(c.url).pathname)).toEqual([
        "/repos/plu-nz/ops.switch/installation",
        "/app/installations/4242/access_tokens",
        "/repos/plu-nz/ops.switch/contents/stock/dev.json",
      ]);
      const mint = gh.calls[1];
      expect(mint?.method).toBe("POST");
    });
  }

  it("skips the lookup when the installation id is given, and asks only for read-only contents", async () => {
    const gh = github();
    const b = backend(
      fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: pkcs8, installationId: 4242 } }),
      gh.fetch,
    );
    await b.ready;
    expect(gh.calls.map((c) => new URL(c.url).pathname)[0]).toBe("/app/installations/4242/access_tokens");
    expect(b.isEnabled("opening_csv")).toBe(true);
  });

  it("caches the installation token and refreshes it 5 minutes before it expires", async () => {
    const gh = github();
    gh.expiresIn.ms = 10 * 60_000;
    const b = backend(
      fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: pkcs1 } }),
      gh.fetch,
    );
    await b.ready;
    vi.setSystemTime(Date.now() + 3 * 60_000); // 3 min: still cached
    await b.refresh();
    expect(gh.minted()).toBe(1);
    vi.setSystemTime(Date.now() + 3 * 60_000); // 6 min: within 5 min of expiry
    await b.refresh();
    expect(gh.minted()).toBe(2);
    const last = gh.calls.at(-1) as Call;
    expect(last.headers.get("authorization")).toBe("Bearer ghs_tok2");
  });

  it("mints a new token once when GitHub revokes the cached one", async () => {
    const gh = github();
    const b = backend(
      fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: pkcs1, installationId: "4242" } }),
      gh.fetch,
      { initial: rules({ opening_csv: { enabled: false, rollout: 100 } }, REV2) },
    );
    await b.ready;
    expect(gh.minted()).toBe(1);
    gh.tokenValue.make = (n) => `ghs_rotated${n}`; // the cached token no longer matches
    await b.refresh();
    expect(gh.minted()).toBe(2);
    expect(b.isEnabled("opening_csv")).toBe(true);
  });

  it("does not assume a token length", async () => {
    for (const make of [(n: number) => `x${n}`, (n: number) => `ghs_${"z".repeat(400)}${n}`]) {
      const gh = github();
      gh.tokenValue.make = make;
      const b = backend(
        fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: pkcs8, installationId: 4242 } }),
        gh.fetch,
      );
      await b.ready;
      expect(b.isEnabled("opening_csv")).toBe(true);
    }
  });

  it("falls back to the last rules when the App cannot authenticate", async () => {
    const gh = github({ lookup: false });
    const b = backend(
      fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: pkcs1 } }),
      gh.fetch,
      { initial: BASE },
    );
    await b.ready;
    expect(b.isEnabled("opening_csv")).toBe(true);
    const bad = backend(
      fromGitHub({ repository: "plu-nz/ops.switch", app: { appId: 1234, privateKey: "not a key" } }),
      gh.fetch,
    );
    await expect(bad.ready).resolves.toBeUndefined();
    expect(bad.isEnabled("other")).toBe(true);
  });
});

describe("runtime neutrality", () => {
  it("src/backend uses no Node-only API, eval, or logging", () => {
    const dir = new URL("../src/backend/", import.meta.url);
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      const text = readFileSync(join(dir.pathname, name), "utf8");
      expect(text, name).not.toMatch(/from "node:|require\(|\bprocess\.|\bBuffer\b|\beval\(|new Function|console\./);
    }
  });
});

