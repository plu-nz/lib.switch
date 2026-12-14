import { Hono, type Context } from "hono";
import {
  CACHE_CONTROL_ERROR,
  CACHE_CONTROL_OK,
  CORS_MAX_AGE_SECONDS,
  ENVIRONMENT_RE,
  FLAG_RE,
  FLAGS_PATH,
  HEADER_KEY,
  HEALTH_PATH,
  KEY_RE,
  PANEL_PREFIX,
  PROJECT_RE,
  REVISION_RE,
  SERVER_TOKEN_RE,
  RULES_PATH,
  SUPPORTED_SNAPSHOT_VERSIONS,
  TOKEN_RE,
  serverTokenSecretName,
  VARY,
  tokenSecretName,
  type EnvironmentFlags,
  type Snapshot,
  type SwitchEnv,
} from "../contract.js";
import { buildRules, isMultivariate, multivariateProblems, serializeRules, stateProblems } from "../rules.js";
import { etagFor, evaluate, ifNoneMatchMatches, serializeBody, sha256Hex } from "../rollout.js";
import { baseHeaders, errorResponse, safePath, timingSafeEqual, withCors } from "./http.js";
import { createPanel, type PanelOptions } from "./panel/index.js";

export type { Snapshot, SwitchEnv } from "../contract.js";
export type { PanelAsset, PanelAssets, PanelOptions } from "./panel/index.js";

const BEARER_RE = /^Bearer ([^\s]+)$/i;
const CHALLENGE = { "WWW-Authenticate": "Bearer realm=\"switch\"" };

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
function authenticate(
  snapshot: Snapshot,
  readSecret: (name: string) => string | undefined,
  hash: string,
  secretName: (project: string, environment: string) => string = tokenSecretName,
): Target | undefined {
  let found: Target | undefined;
  let matches = 0;
  for (const [project, p] of Object.entries(snapshot.projects)) {
    for (const [environment, flags] of Object.entries(p.environments)) {
      const secret = normalizeSecret(readSecret(secretName(project, environment)));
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
  if (typeof value["schemaVersion"] !== "number" || !SUPPORTED_SNAPSHOT_VERSIONS.includes(value["schemaVersion"])) {
    return fail(`unsupported schemaVersion; expected ${SUPPORTED_SNAPSHOT_VERSIONS.join(" or ")}`);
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
        const problems = isMultivariate(state) ? multivariateProblems(state) : stateProblems(state);
        if (problems.length > 0) return fail(`state of "${project}/${environment}/${name}": ${problems.join("; ")}`);
      }
    }
  }
  return value as unknown as Snapshot;
}

/** Where `createSwitchApp` reads token hashes from. */
export interface SwitchAppOptions {
  /**
   * Returns the token hash (64 hex characters) stored for `SWITCH_TOKEN_<PROJECT>_<ENV>`, or
   * `undefined`. The Hono context of the current request is passed as the second argument for
   * runtimes whose secrets are per request (Cloudflare bindings); other runtimes ignore it.
   */
  secret(name: string, c: Context): string | undefined;
  /**
   * Turns the panel on: the single-page app at `/`, sign-in under `/panel/auth/`, and the panel
   * API under `/panel/api/`. The panel also reads `SWITCH_GITHUB_CLIENT_ID`,
   * `SWITCH_GITHUB_CLIENT_SECRET` and `SWITCH_SESSION_KEY` through `secret`. Without it the app
   * behaves exactly as before and every path outside `/v1/flags` and `/healthz` is a 404.
   */
  panel?: PanelOptions;
}
/**
 * Builds the runtime-neutral Switch app for a compiled snapshot (validated at runtime; throws on
 * invalid input). Tokens are verified against the hashes returned by `options.secret`.
 * The app never logs and never reads anything but the three request headers. It uses only the
 * Fetch API and WebCrypto.
 */
export function createSwitchApp(input: unknown, options: SwitchAppOptions): Hono<{ Bindings: SwitchEnv }> {
  const snapshot = parseSnapshot(input);
  const app = new Hono<{ Bindings: SwitchEnv }>();
  const panel = options.panel ? createPanel(snapshot, options.panel) : undefined;
  app.onError((_err, c) => errorResponse("internal", safePath(c.req.raw)));

  app.all("*", async (c) => {
    const request = c.req.raw;
    const path = new URL(request.url).pathname;
    const method = request.method;
    const readOnly = method === "GET" || method === "HEAD";

    if (panel && (path === "/" || path.startsWith(PANEL_PREFIX))) {
      return panel.handle(request, (name) => options.secret(name, c));
    }
    if (path === HEALTH_PATH) {
      if (!readOnly) return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD" });
      return new Response(JSON.stringify({ ok: true, revision: snapshot.revision }), {
        status: 200,
        headers: baseHeaders(CACHE_CONTROL_ERROR),
      });
    }

    if (path === RULES_PATH) return rules(c, snapshot, options, path, method);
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
    const target = authenticate(snapshot, (name) => options.secret(name, c), await sha256Hex(bearer));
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

  return app;
}

/**
 * `GET /v1/rules`: the rules document of the project and environment of a server token. For
 * backends only: no CORS headers, and a client token (or no token) is a 401, as a server token is
 * on `/v1/flags`.
 */
async function rules(
  c: Context,
  snapshot: Snapshot,
  options: SwitchAppOptions,
  path: string,
  method: string,
): Promise<Response> {
  const request = c.req.raw;
  if (method !== "GET" && method !== "HEAD") return errorResponse("method_not_allowed", path, { Allow: "GET, HEAD" });
  const bearer = BEARER_RE.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (bearer === undefined || !SERVER_TOKEN_RE.test(bearer)) return errorResponse("unauthorized", path, CHALLENGE);
  const target = authenticate(snapshot, (name) => options.secret(name, c), await sha256Hex(bearer), serverTokenSecretName);
  if (!target) return errorResponse("unauthorized", path, CHALLENGE);
  const body = serializeRules(buildRules(snapshot, target.project, target.environment));
  const etag = await etagFor(body);
  const headers = baseHeaders(CACHE_CONTROL_OK);
  headers.set("ETag", etag);
  headers.set("Vary", "Authorization");
  if (ifNoneMatchMatches(request.headers.get("If-None-Match"), etag)) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers });
}
