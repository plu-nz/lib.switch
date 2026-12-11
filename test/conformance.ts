import { afterEach, describe, expect, it, vi } from "vitest";
import vectors from "./vectors.json" with { type: "json" };
import { compileFiles } from "../src/compiler/compile.js";
import { generateToken } from "../src/compiler/token.js";
import type { Snapshot, SwitchEnv, SwitchWorker } from "../src/contract.js";
import { CORS_ALLOW_HEADERS, RESERVED_PATHS } from "../src/contract.js";
import { etagFor } from "../src/rollout.js";

const REV = "0123456789abcdef0123456789abcdef01234567";
const CHALLENGE = 'Bearer realm="switch"';
const ORIGIN = "https://switch.plu.nz";

const snapshot: Snapshot = {
  schemaVersion: 1,
  revision: REV,
  projects: {
    stock: {
      environments: {
        dev: { opening_csv: { enabled: true, rollout: 100 }, new_scanner: { enabled: true, rollout: 100 } },
        prod: {
          opening_csv: { enabled: true, rollout: 100 },
          new_scanner: { enabled: false, rollout: 100 },
          half: { enabled: true, rollout: 50 },
        },
      },
    },
    shop: { environments: { prod: { opening_csv: { enabled: false, rollout: 100 }, only_shop: { enabled: true, rollout: 100 } } } },
  },
};

/** What a runtime adapter must provide to join the conformance suite. */
export interface Adapter {
  name: string;
  /** Validates the snapshot (throws on invalid input) and returns a handler; `env` carries the token hashes by secret name. */
  create(snapshot: unknown): SwitchWorker;
}

/** The HTTP contract of docs/contract.md, run against one runtime adapter. */
export function runConformance(adapter: Adapter): void {
describe(`conformance: ${adapter.name}`, () => {
  async function setup() {
    const stockDev = await generateToken("stock", "dev");
    const stockProd = await generateToken("stock", "prod");
    const shopProd = await generateToken("shop", "prod");
    const env: SwitchEnv = {
      [stockDev.secretName]: stockDev.hash,
      [stockProd.secretName]: stockProd.hash,
      [shopProd.secretName]: shopProd.hash,
    };
    const worker = adapter.create(snapshot);
    const get = (path: string, init: RequestInit = {}, e: SwitchEnv = env) =>
      worker.fetch(new Request(ORIGIN + path, init), e);
    const flags = (token: string, headers: Record<string, string> = {}, path = "/v1/flags") =>
      get(path, { headers: { Authorization: `Bearer ${token}`, ...headers } });
    return { env, get, flags, stockDev, stockProd, shopProd, worker };
  }

  afterEach(() => vi.restoreAllMocks());

  describe("authentication", () => {
    it("401 for missing, malformed and unknown tokens", async () => {
      const { get, flags } = await setup();
      const unknown = (await generateToken("stock", "prod")).token;
      const attempts: Response[] = [
        await get("/v1/flags"),
        await get("/v1/flags", { headers: { Authorization: "Bearer" } }),
        await get("/v1/flags", { headers: { Authorization: "Basic abc" } }),
        await flags("swt_short"),
        await flags(`${unknown}x`),
        await flags(unknown),
        await get("/v1/flags", { headers: { Authorization: "Bearer a b" } }),
      ];
      for (const res of attempts) {
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ error: "unauthorized" });
        expect(res.headers.get("WWW-Authenticate")).toBe(CHALLENGE);
        expect(res.headers.get("Cache-Control")).toBe("no-store");
        expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
      }
    });

    it("a pair without a secret is unreachable", async () => {
      const { get, flags, stockProd, env } = await setup();
      const partial = { ...env };
      delete partial[stockProd.secretName];
      const res = await get("/v1/flags", { headers: { Authorization: `Bearer ${stockProd.token}` } }, partial);
      expect(res.status).toBe(401);
      expect((await flags(stockProd.token)).status).toBe(200);
    });

    it("a plaintext token or a different hash as secret does not match", async () => {
      const { get, stockProd } = await setup();
      const res = await get(
        "/v1/flags",
        { headers: { Authorization: `Bearer ${stockProd.token}` } },
        { [stockProd.secretName]: stockProd.token },
      );
      expect(res.status).toBe(401);
    });

    it("accepts a case-insensitive Bearer scheme", async () => {
      const { get, stockDev } = await setup();
      const res = await get("/v1/flags", { headers: { Authorization: `bearer ${stockDev.token}` } });
      expect(res.status).toBe(200);
    });

    it("isolates projects and environments", async () => {
      const { flags, stockDev, stockProd, shopProd } = await setup();
      expect(await (await flags(stockDev.token)).json()).toEqual({
        flags: { new_scanner: true, opening_csv: true },
        revision: REV,
      });
      expect(await (await flags(stockProd.token)).json()).toEqual({
        flags: { half: false, new_scanner: false, opening_csv: true },
        revision: REV,
      });
      expect(await (await flags(shopProd.token)).json()).toEqual({
        flags: { only_shop: true, opening_csv: false },
        revision: REV,
      });
    });
  });

  describe("secrets", () => {
    it("trims and lowercases a secret before comparing", async () => {
      const { flags, stockProd, env } = await setup();
      const messy = { ...env, [stockProd.secretName]: `  ${stockProd.hash.toUpperCase()}\n` };
      const worker = adapter.create(snapshot);
      const res = await worker.fetch(
        new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${stockProd.token}` } }),
        messy,
      );
      expect(res.status).toBe(200);
      expect((await flags(stockProd.token)).status).toBe(200);
    });

    it("treats a secret that is not 64 hex characters as missing", async () => {
      const { stockProd, env } = await setup();
      const worker = adapter.create(snapshot);
      const bad = [
        stockProd.hash.slice(0, 63),
        stockProd.hash + "0",
        stockProd.hash.slice(0, 63) + "g",
        stockProd.token,
        "",
      ];
      for (const secret of bad) {
        const res = await worker.fetch(
          new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${stockProd.token}` } }),
          { ...env, [stockProd.secretName]: secret },
        );
        expect(res.status).toBe(401);
      }
    });

    it("returns 401 when one token hash matches more than one pair", async () => {
      const { stockProd, shopProd, env } = await setup();
      const worker = adapter.create(snapshot);
      const res = await worker.fetch(
        new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${stockProd.token}` } }),
        { ...env, [shopProd.secretName]: stockProd.hash },
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "unauthorized" });
    });
  });

  describe("GET /v1/flags", () => {
    it("returns the exact body, headers and an ETag matching the vector", async () => {
      const worker = adapter.create({
        schemaVersion: 1,
        revision: REV,
        projects: { stock: { environments: { prod: { opening_csv: { enabled: true, rollout: 100 }, new_scanner: { enabled: false, rollout: 100 } } } } },
      });
      const t = await generateToken("stock", "prod");
      const res = await worker.fetch(
        new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${t.token}` } }),
        { [t.secretName]: t.hash },
      );
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toBe(vectors.etag.body);
      expect(res.headers.get("ETag")).toBe(vectors.etag.etag);
      expect(await etagFor(text)).toBe(vectors.etag.etag);
      expect(res.headers.get("Cache-Control")).toBe("private, no-cache");
      expect(res.headers.get("Vary")).toBe("Authorization, X-Switch-Key");
      expect(res.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(res.headers.get("Access-Control-Allow-Headers")).toBe(CORS_ALLOW_HEADERS);
      expect(res.headers.get("Access-Control-Expose-Headers")).toBe("etag");
      expect(text).not.toContain("stock");
      expect(text).not.toContain("prod");
    });

    it("returns 304 with the same headers for matching If-None-Match", async () => {
      const { flags, stockProd } = await setup();
      const first = await flags(stockProd.token);
      const etag = first.headers.get("ETag") as string;
      const strong = etag.slice(2);
      for (const value of [etag, strong, `"other", ${etag}`, `W/"zzz" , ${strong}`, "*"]) {
        const res = await flags(stockProd.token, { "If-None-Match": value });
        expect(res.status, value).toBe(304);
        expect(await res.text()).toBe("");
        for (const h of ["ETag", "Cache-Control", "Vary", "Content-Type", "X-Content-Type-Options", "Access-Control-Allow-Origin", "Access-Control-Expose-Headers"]) {
          expect(res.headers.get(h), h).toBe(first.headers.get(h));
        }
      }
      for (const value of ["\"nope\"", "W/\"nope\"", ""]) {
        expect((await flags(stockProd.token, { "If-None-Match": value })).status).toBe(200);
      }
    });

    it("a different key changes the ETag only when it changes the result", async () => {
      const { flags, stockProd } = await setup();
      const noKey = await flags(stockProd.token);
      const withKey = await flags(stockProd.token, { "X-Switch-Key": "a" });
      const stale = await flags(stockProd.token, { "X-Switch-Key": "a", "If-None-Match": noKey.headers.get("ETag") as string });
      expect(withKey.status).toBe(200);
      expect(stale.status).toBe(withKey.headers.get("ETag") === noKey.headers.get("ETag") ? 304 : 200);
    });

    it("400 invalid_key for bad keys, with CORS and no-store", async () => {
      const { flags, stockProd } = await setup();
      for (const key of ["", "a b", "tab\there", "x".repeat(129), "ü"]) {
        const res = await flags(stockProd.token, { "X-Switch-Key": key });
        expect(res.status, JSON.stringify(key)).toBe(400);
        expect(await res.json()).toEqual({ error: "invalid_key" });
        expect(res.headers.get("Cache-Control")).toBe("no-store");
        expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
      }
      expect((await flags(stockProd.token, { "X-Switch-Key": "x".repeat(128) })).status).toBe(200);
    });

    it("an invalid token wins over an invalid key", async () => {
      const { get } = await setup();
      const res = await get("/v1/flags", { headers: { "X-Switch-Key": "bad key" } });
      expect(res.status).toBe(401);
    });

    it("without a key only 100% flags can be true", async () => {
      const { flags, stockProd } = await setup();
      const body = (await (await flags(stockProd.token)).json()) as { flags: Record<string, boolean> };
      expect(body.flags["half"]).toBe(false);
      expect(body.flags["opening_csv"]).toBe(true);
    });

    it("a 50% rollout enables 50% +- 2% of 10,000 keys, stable per key", async () => {
      const { flags, stockProd } = await setup();
      let on = 0;
      const total = 10_000;
      for (let i = 0; i < total; i++) {
        const key = `${crypto.randomUUID()}`;
        const body = (await (await flags(stockProd.token, { "X-Switch-Key": key })).json()) as { flags: Record<string, boolean> };
        if (body.flags["half"]) on++;
        if (i < 50) {
          const again = (await (await flags(stockProd.token, { "X-Switch-Key": key })).json()) as { flags: Record<string, boolean> };
          expect(again.flags["half"]).toBe(body.flags["half"]);
        }
      }
      expect(on / total).toBeGreaterThan(0.48);
      expect(on / total).toBeLessThan(0.52);
    }, 60_000);

    it("works with a snapshot produced by the compiler", async () => {
      const snap = compileFiles(
        [{ name: "stock.yaml", text: "project: stock\nenvironments: [prod]\nflags:\n  a_flag:\n    description: x\n    prod: { enabled: true }\n" }],
        REV,
      );
      const t = await generateToken("stock", "prod");
      const res = await adapter.create(snap).fetch(
        new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${t.token}` } }),
        { [t.secretName]: t.hash },
      );
      expect(await res.json()).toEqual({ flags: { a_flag: true }, revision: REV });
    });
  });

  describe("CORS and routing", () => {
    it("OPTIONS /v1/flags is a 204 preflight without a token", async () => {
      const { get } = await setup();
      const res = await get("/v1/flags", {
        method: "OPTIONS",
        headers: { Origin: "https://app.example", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization" },
      });
      expect(res.status).toBe(204);
      expect(await res.text()).toBe("");
      expect(res.headers.get("Access-Control-Max-Age")).toBe("7200");
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(res.headers.get("Access-Control-Allow-Headers")).toBe(CORS_ALLOW_HEADERS);
      expect(res.headers.get("Access-Control-Expose-Headers")).toBe("etag");
    });

    it("keeps the reserved paths at 404 not_found for every method", async () => {
      const { get, stockProd } = await setup();
      for (const path of RESERVED_PATHS) {
        for (const method of ["GET", "HEAD", "POST", "OPTIONS"]) {
          const res = await get(path, {
            method,
            headers: { Authorization: `Bearer ${stockProd.token}` },
          });
          expect(res.status, `${method} ${path}`).toBe(404);
          if (method !== "HEAD") expect(await res.json()).toEqual({ error: "not_found" });
        }
      }
    });
    it("never reads or sets cookies on /v1/ and /healthz", async () => {
      const { get, stockProd } = await setup();
      const cookie = "switch_session=AAAA; switch_oauth=BBBB";
      for (const path of ["/v1/flags", "/healthz", "/v1/flags?x=1"]) {
        const plain = await get(path, { headers: { Authorization: `Bearer ${stockProd.token}` } });
        const withCookie = await get(path, { headers: { Authorization: `Bearer ${stockProd.token}`, Cookie: cookie } });
        expect(withCookie.status, path).toBe(plain.status);
        expect(await withCookie.text(), path).toBe(await plain.text());
        for (const res of [plain, withCookie]) {
          expect(res.headers.get("Set-Cookie"), path).toBeNull();
          expect(res.headers.getSetCookie(), path).toEqual([]);
        }
        expect(withCookie.headers.get("ETag"), path).toBe(plain.headers.get("ETag"));
      }
    });
    it("GET /healthz needs no token and is no-store", async () => {
      const { get } = await setup();
      const res = await get("/healthz");
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, revision: REV });
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
    });

    it("404 not_found for unknown paths, with CORS under /v1", async () => {
      const { get } = await setup();
      for (const path of ["/", "/v1", "/v1/", "/v1/other", "/v1/flags/", "/flags", "/healthz/"]) {
        const res = await get(path);
        expect(res.status, path).toBe(404);
        expect(await res.json()).toEqual({ error: "not_found" });
        expect(res.headers.get("Cache-Control")).toBe("no-store");
        expect(res.headers.get("Access-Control-Allow-Origin") !== null).toBe(path.startsWith("/v1"));
      }
    });

    it("405 method_not_allowed with Allow", async () => {
      const { get } = await setup();
      for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
        const res = await get("/v1/flags", { method, body: "{}" });
        expect(res.status).toBe(405);
        expect(await res.json()).toEqual({ error: "method_not_allowed" });
        expect(res.headers.get("Allow")).toBe("GET, HEAD, OPTIONS");
        expect(res.headers.get("Cache-Control")).toBe("no-store");
        expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
      }
      const health = await get("/healthz", { method: "POST", body: "{}" });
      expect(health.status).toBe(405);
      expect(health.headers.get("Allow")).toBe("GET, HEAD");
    });

    it("500 internal when evaluation throws, with CORS and no leak", async () => {
      const t = await generateToken("stock", "prod");
      const throwing = new Proxy({} as SwitchEnv, {
        get() {
          throw new Error("secret boom");
        },
      });
      const res500 = await adapter.create(snapshot).fetch(
        new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${t.token}` } }),
        throwing,
      );
      expect(res500.status).toBe(500);
      const text = await res500.text();
      expect(JSON.parse(text)).toEqual({ error: "internal" });
      expect(text).not.toContain("boom");
      expect(res500.headers.get("Cache-Control")).toBe("no-store");
      expect(res500.headers.get("Access-Control-Allow-Origin")).toBe("*");
    });
  });

  describe("factory and logging", () => {
    it("refuses a snapshot with another schemaVersion", () => {
      expect(() => adapter.create({ ...snapshot, schemaVersion: 2 as never })).toThrow(/schemaVersion/);
      expect(() => adapter.create({ ...snapshot, schemaVersion: undefined as never })).toThrow();
    });

    it("accepts a JSON-imported snapshot without a cast and rejects invalid shapes", () => {
      const parsed: unknown = JSON.parse(JSON.stringify(snapshot));
      expect(() => adapter.create(parsed)).not.toThrow();
      const bad: unknown[] = [
        null,
        [],
        "x",
        { ...snapshot, revision: 5 },
        { ...snapshot, revision: "" },
        { ...snapshot, revision: "main" },
        { ...snapshot, revision: "ABCDEF0123456789abcdef0123456789abcdef01" },
        { ...snapshot, revision: "0123456789abcdef" },
        { ...snapshot, projects: [] },
        { ...snapshot, projects: { Stock: snapshot.projects["stock"] } },
        { ...snapshot, projects: { stock: {} } },
        { ...snapshot, projects: { stock: { environments: { dev: { Bad: { enabled: true, rollout: 100 } } } } } },
        { ...snapshot, projects: { stock: { environments: { dev: { a: { enabled: "x", rollout: 100 } } } } } },
        { ...snapshot, projects: { stock: { environments: { dev: { a: { enabled: true, rollout: 101 } } } } } },
        { ...snapshot, projects: { stock: { environments: { dev: { a: { enabled: true } } } } } },
      ];
      for (const value of bad) expect(() => adapter.create(value)).toThrow(/invalid snapshot/);
    });

    it("accepts the local revision", () => {
      expect(() => adapter.create({ ...snapshot, revision: "local" })).not.toThrow();
    });

    it("never calls console.*", async () => {
      const spies = (["log", "info", "warn", "error", "debug", "trace"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
      const { get, flags, stockProd } = await setup();
      await flags(stockProd.token);
      await flags(stockProd.token, { "X-Switch-Key": "bad key" });
      await get("/v1/flags");
      await get("/nope");
      await get("/healthz");
      await get("/v1/flags", { method: "POST" });
      await get("/v1/flags", { method: "OPTIONS" });
      const throwing = new Proxy({} as SwitchEnv, { get() { throw new Error("boom"); } });
      await adapter.create(snapshot).fetch(new Request(ORIGIN + "/v1/flags", { headers: { Authorization: `Bearer ${stockProd.token}` } }), throwing);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    });
  });
});
}
