import { Hono } from "hono";
import {
  CACHE_CONTROL_ERROR,
  CACHE_CONTROL_OK,
  CONTENT_TYPE_JSON,
  CORS_ALLOW_HEADERS,
  CORS_EXPOSE_HEADERS,
  CORS_MAX_AGE_SECONDS,
  ENVIRONMENT_RE,
  ERROR_STATUS,
  FLAG_RE,
  FLAGS_PATH,
  HEADER_KEY,
  HEALTH_PATH,
  KEY_RE,
  PROJECT_RE,
  REVISION_RE,
  SNAPSHOT_SCHEMA_VERSION,
  TOKEN_RE,
  VARY,
  tokenSecretName,
  type EnvironmentFlags,
  type ErrorCode,
  type Snapshot,
  type SwitchEnv,
  type SwitchWorker,
} from "../contract.js";
import { etagFor, evaluate, ifNoneMatchMatches, serializeBody, sha256Hex } from "../rollout.js";

export type { Snapshot, SwitchEnv, SwitchWorker } from "../contract.js";

const BEARER_RE = /^Bearer ([^\s]+)$/i;
const CHALLENGE = { "WWW-Authenticate": "Bearer realm=\"switch\"" };

function isApiPath(path: string): boolean {
  return path === "/v1" || path.startsWith("/v1/");
}

function withCors(headers: Headers, path: string): Headers {
  if (isApiPath(path)) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
    headers.set("Access-Control-Expose-Headers", CORS_EXPOSE_HEADERS);
  }
  return headers;
}

function baseHeaders(cacheControl: string): Headers {
  return new Headers({
    "Content-Type": CONTENT_TYPE_JSON,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
  });
}

function errorResponse(code: ErrorCode, path: string, extra?: Record<string, string>): Response {
  const headers = baseHeaders(CACHE_CONTROL_ERROR);
  for (const [k, v] of Object.entries(extra ?? {})) headers.set(k, v);
  return new Response(JSON.stringify({ error: code }), {
    status: ERROR_STATUS[code],
    headers: withCors(headers, path),
  });
}

/** Constant-time comparison of two strings; no early exit on the first differing character. */
function timingSafeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

interface Target {
  project: string;
  environment: string;
  flags: EnvironmentFlags;
}

const HASH_RE = /^[0-9a-f]{64}$/;

/** A secret is trimmed and lowercased; anything but 64 hex characters counts as missing. */
function normalizeSecret(value: string | undefined): string | undefined {
  const secret = value?.trim().toLowerCase();
  return secret !== undefined && HASH_RE.test(secret) ? secret : undefined;
}

/**
 * Finds the project and environment whose secret equals the token hash, checking
 * every pair. A hash that matches more than one pair is ambiguous and matches none.
 */
function authenticate(snapshot: Snapshot, env: SwitchEnv, hash: string): Target | undefined {
  let found: Target | undefined;
  let matches = 0;
  for (const [project, p] of Object.entries(snapshot.projects)) {
    for (const [environment, flags] of Object.entries(p.environments)) {
      const secret = normalizeSecret(env[tokenSecretName(project, environment)]);
      if (secret === undefined) continue;
      if (timingSafeEqual(secret, hash)) {
        matches++;
        found ??= { project, environment, flags };
      }
    }
  }
  return matches === 1 ? found : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Throws unless `value` is a valid version 1 snapshot; returns it typed. */
export function parseSnapshot(value: unknown): Snapshot {
  const fail = (what: string): never => {
    throw new Error(`invalid snapshot: ${what}`);
  };
  if (!isRecord(value)) return fail("not an object");
  if (value["schemaVersion"] !== SNAPSHOT_SCHEMA_VERSION) {
    return fail(`unsupported schemaVersion; expected ${SNAPSHOT_SCHEMA_VERSION}`);
  }
  if (typeof value["revision"] !== "string" || !REVISION_RE.test(value["revision"])) {
    return fail(`revision; expected a 40-character lowercase hex commit or "local"`);
  }
  const projects = value["projects"];
  if (!isRecord(projects)) return fail("projects");
  for (const [project, p] of Object.entries(projects)) {
    if (!PROJECT_RE.test(project)) return fail(`project name "${project}"`);
    if (!isRecord(p) || !isRecord(p["environments"])) return fail(`environments of "${project}"`);
    for (const [environment, flags] of Object.entries(p["environments"])) {
      if (!ENVIRONMENT_RE.test(environment)) return fail(`environment name "${environment}"`);
      if (!isRecord(flags)) return fail(`flags of "${project}/${environment}"`);
      for (const [name, state] of Object.entries(flags)) {
        if (!FLAG_RE.test(name)) return fail(`flag name "${name}"`);
        if (
          !isRecord(state) ||
          typeof state["enabled"] !== "boolean" ||
          !Number.isInteger(state["rollout"]) ||
          (state["rollout"] as number) < 0 ||
          (state["rollout"] as number) > 100
        ) {
          return fail(`state of "${project}/${environment}/${name}"`);
        }
      }
    }
  }
  return value as unknown as Snapshot;
}

/**
 * Builds the Switch Worker for a compiled snapshot (validated at runtime; throws on invalid input). Tokens are verified against
 * the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values) of the Worker env.
 * The Worker never logs and never reads anything but the three request headers.
 */
export function createSwitchWorker(input: unknown): SwitchWorker {
  const snapshot = parseSnapshot(input);

  const app = new Hono<{ Bindings: SwitchEnv }>();

  app.onError((_err, c) => errorResponse("internal", new URL(c.req.url).pathname));

  app.all("*", async (c) => {
    const request = c.req.raw;
    const path = new URL(request.url).pathname;
    const method = request.method;
    const readOnly = method === "GET" || method === "HEAD";

    if (path === HEALTH_PATH) {
      if (!readOnly) return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD" });
      return new Response(JSON.stringify({ ok: true, revision: snapshot.revision }), {
        status: 200,
        headers: baseHeaders(CACHE_CONTROL_ERROR),
      });
    }

    if (path !== FLAGS_PATH) return errorResponse("not_found", path);

    if (method === "OPTIONS") {
      const headers = withCors(new Headers(), path);
      headers.set("Access-Control-Max-Age", String(CORS_MAX_AGE_SECONDS));
      return new Response(null, { status: 204, headers });
    }
    if (!readOnly) {
      return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD, OPTIONS" });
    }

    const bearer = BEARER_RE.exec(request.headers.get("Authorization") ?? "")?.[1];
    if (bearer === undefined || !TOKEN_RE.test(bearer)) {
      return errorResponse("unauthorized", path, CHALLENGE);
    }
    const target = authenticate(snapshot, c.env ?? {}, await sha256Hex(bearer));
    if (!target) {
      return errorResponse("unauthorized", path, CHALLENGE);
    }

    const key = request.headers.get(HEADER_KEY) ?? undefined;
    if (key !== undefined && !KEY_RE.test(key)) return errorResponse("invalid_key", path);

    const body = serializeBody(await evaluate(target.flags, key), snapshot.revision);
    const etag = await etagFor(body);
    const headers = baseHeaders(CACHE_CONTROL_OK);
    headers.set("ETag", etag);
    headers.set("Vary", VARY);
    withCors(headers, path);

    if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(body, { status: 200, headers });
  });

  return {
    async fetch(request, env) {
      try {
        return await app.fetch(request, env);
      } catch {
        let path = "/";
        try {
          path = new URL(request.url).pathname;
        } catch {
          // keep "/"
        }
        return errorResponse("internal", path);
      }
    },
  };
}
