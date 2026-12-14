/**
 * The panel: single-page app assets, GitHub sign-in, and the panel API. Runtime-neutral (Fetch API
 * and WebCrypto only), never logs, and never touches `/v1/` or `/healthz`.
 */
import {
  PANEL_API_PREFIX,
  PANEL_ASSETS_PREFIX,
  PANEL_AUTH_PREFIX,
  PANEL_CALLBACK_PATH,
  PANEL_CHANGES_PATH,
  PANEL_DEPLOYS_PATH,
  PANEL_ERROR_STATUS,
  PANEL_HEADER,
  PANEL_LOGIN_PATH,
  PANEL_LOGOUT_PATH,
  PANEL_PULLS_PREFIX,
  PANEL_SESSION_PATH,
  PANEL_STATE_PATH,
  OAUTH_COOKIE,
  SECRET_GITHUB_CLIENT_ID,
  SECRET_GITHUB_CLIENT_SECRET,
  SECRET_SESSION_KEY,
  SESSION_COOKIE,
  CONTENT_TYPE_JSON,
  type InstanceData,
  type PanelErrorCode,
  type PanelErrorResponse,
  type PanelSession,
  type Snapshot,
} from "../../contract.js";
import { timingSafeEqual } from "../http.js";
import { UI_ASSETS } from "./ui-assets.generated.js";
import { assetCacheControl, panelHeaders, type PanelAssets } from "./assets.js";
import { applyChange, githubFailure, parseChange } from "./changes.js";
import { readCookie } from "./cookies.js";
import { importSessionKey, pkceChallenge, randomToken } from "./crypto.js";
import { PanelFailure } from "./failure.js";
import { GITHUB_API, GITHUB_WEB, createGithub, repoApi, type Fetch } from "./github.js";
import { parseInstance } from "./instance.js";
import {
  clearOAuthCookie,
  clearSessionCookie,
  ensureFresh,
  exchangeCode,
  openOAuth,
  openSession,
  revokeToken,
  sealOAuth,
  sealSession,
  type GithubApp,
  type Session,
} from "./session.js";
import { closePull, mergePull, previewPull, updatePull } from "./pulls.js";
import { loadDeploys, loadState } from "./state.js";
export type { PanelAsset, PanelAssets } from "./assets.js";
/** Enables the panel on an app or Worker. */
export interface PanelOptions {
  /** Content of `.switch/instance.json`, written by `switch compile` (validated; throws when invalid). */
  instance: unknown;
  /** The built single-page app. Default: the embedded UI (ui-assets.generated.ts). An empty map serves no page at all. */
  assets?: PanelAssets;
  /** Transport for GitHub (REST and OAuth). Default: the global `fetch`. */
  fetch?: Fetch;
  /** Clock in epoch milliseconds. Default: `Date.now`. */
  now?: () => number;
  /** Pause between checks while GitHub computes whether a pull request merges. Default: `setTimeout`. */
  wait?: (ms: number) => Promise<void>;
  /** Endpoint overrides for GitHub Enterprise and tests. */
  githubApi?: string;
  githubWeb?: string;
}
export interface Panel {
  /** Answers any request whose path is `/` or starts with `/panel/`. */
  handle(request: Request, secret: (name: string) => string | undefined): Promise<Response>;
}
function jsonResponse(status: number, body: unknown, cookies: string[] = []): Response {
  const headers = panelHeaders("no-store");
  headers.set("Content-Type", CONTENT_TYPE_JSON);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
}
function errorResponse(failure: PanelFailure, cookies: string[] = [], extra: Record<string, string> = {}): Response {
  const body: PanelErrorResponse = { error: failure.code };
  if (failure.problems) body.problems = failure.problems;
  if (failure.fallback) body.fallback = failure.fallback;
  const res = jsonResponse(PANEL_ERROR_STATUS[failure.code], body, cookies);
  for (const [k, v] of Object.entries(extra)) res.headers.set(k, v);
  return res;
}
const fail = (code: PanelErrorCode, extra?: Record<string, string>): Response =>
  errorResponse(new PanelFailure(code), [], extra);
export function createPanel(snapshot: Snapshot, options: PanelOptions): Panel {
  const instance: InstanceData = parseInstance(options.instance);
  const assets = options.assets ?? UI_ASSETS;
  const fetchImpl: Fetch = options.fetch ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const api = options.githubApi ?? GITHUB_API;
  const web = options.githubWeb ?? GITHUB_WEB;
  const origin = new URL(instance.address).origin;
  const redirectUri = `${origin}${PANEL_CALLBACK_PATH}`;
  /** State-changing requests: POST, JSON, same origin, and the panel header. */
  function csrfOk(request: Request): boolean {
    return (
      request.method === "POST" &&
      (request.headers.get("Content-Type") ?? "").toLowerCase().startsWith("application/json") &&
      request.headers.get("Origin") === origin &&
      request.headers.get(PANEL_HEADER) === "1"
    );
  }
  function asset(request: Request, path: string): Response {
    const file = assets[path];
    if (!file) return fail("not_found");
    if (request.method !== "GET" && request.method !== "HEAD") return fail("method_not_allowed", { Allow: "GET, HEAD" });
    const headers = panelHeaders(assetCacheControl(path));
    headers.set("Content-Type", file.contentType);
    return new Response(request.method === "HEAD" ? null : (file.body as BodyInit), { status: 200, headers });
  }
  function githubApp(secret: (name: string) => string | undefined): GithubApp | undefined {
    const clientId = secret(SECRET_GITHUB_CLIENT_ID)?.trim();
    const clientSecret = secret(SECRET_GITHUB_CLIENT_SECRET)?.trim();
    return clientId && clientSecret ? { clientId, clientSecret } : undefined;
  }
  async function login(request: Request, secret: (name: string) => string | undefined): Promise<Response> {
    if (request.method !== "GET") return fail("method_not_allowed", { Allow: "GET" });
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    if (!key || !app) return fail("not_configured");
    const state = randomToken(16);
    const verifier = randomToken(32);
    const url = new URL(`${web}/login/oauth/authorize`);
    url.searchParams.set("client_id", app.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", await pkceChallenge(verifier));
    url.searchParams.set("code_challenge_method", "S256");
    const headers = panelHeaders("no-store");
    headers.set("Location", url.toString());
    headers.append("Set-Cookie", await sealOAuth(key, { state, verifier, expires: now() + 600_000 }));
    return new Response(null, { status: 302, headers });
  }
  async function callback(request: Request, secret: (name: string) => string | undefined): Promise<Response> {
    if (request.method !== "GET") return fail("method_not_allowed", { Allow: "GET" });
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    if (!key || !app) return fail("not_configured");
    const denied = (): Response => {
      const headers = panelHeaders("no-store");
      headers.set("Location", "/?auth=failed");
      headers.append("Set-Cookie", clearOAuthCookie());
      return new Response(null, { status: 302, headers });
    };
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const cookie = readCookie(request.headers.get("Cookie"), OAUTH_COOKIE);
    if (!code || !state || !cookie) return denied();
    const pending = await openOAuth(key, cookie, now());
    if (!pending || !timingSafeEqual(pending.state, state)) return denied();
    const session = await exchangeCode(fetchImpl, app, { code, verifier: pending.verifier, redirectUri }, now(), { web, api });
    if (!session) return denied();
    const headers = panelHeaders("no-store");
    headers.set("Location", "/");
    headers.append("Set-Cookie", await sealSession(key, session));
    headers.append("Set-Cookie", clearOAuthCookie());
    return new Response(null, { status: 302, headers });
  }
  async function logout(request: Request, secret: (name: string) => string | undefined): Promise<Response> {
    if (request.method !== "POST") return fail("method_not_allowed", { Allow: "POST" });
    if (!csrfOk(request)) return fail("forbidden");
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    const cookie = readCookie(request.headers.get("Cookie"), SESSION_COOKIE);
    if (key && app && cookie) {
      const session = await openSession(key, cookie);
      if (session) await revokeToken(fetchImpl, app, session.accessToken, api);
    }
    return jsonResponse(200, { ok: true }, [clearSessionCookie()]);
  }
  async function readBody(request: Request): Promise<unknown> {
    try {
      return JSON.parse(await request.text()) as unknown;
    } catch {
      throw new PanelFailure("bad_request", ["body must be JSON"]);
    }
  }
  const PULL_PATH_RE = /^\/panel\/api\/pulls\/(\d{1,9})(?:\/(merge|close|update))?$/;
  const SHA_RE = /^[0-9a-f]{40}$/;
  async function apiRoute(request: Request, path: string, secret: (name: string) => string | undefined): Promise<Response> {
    const pull = path.startsWith(PANEL_PULLS_PREFIX) ? PULL_PATH_RE.exec(path) : null;
    const pullNumber = pull ? Number(pull[1]) : 0;
    const pullAction = pull?.[2];
    const route = ((): ((s: Session) => Promise<Response>) | undefined => {
      if (pull) {
        const pullCtx = (s: Session) => ({
          api: repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository),
          instance,
          web,
          wait,
        });
        if (!pullAction) return async (s) => jsonResponse(200, await previewPull(pullCtx(s), pullNumber));
        return async (s) => {
          const body = await readBody(request);
          if (typeof body !== "object" || body === null || Array.isArray(body)) throw new PanelFailure("bad_request", ["body must be a JSON object"]);
          for (const key of Object.keys(body)) if (key !== "sha") throw new PanelFailure("bad_request", [`unknown field "${key}"`]);
          const sha = (body as { sha?: unknown }).sha;
          if (typeof sha !== "string" || !SHA_RE.test(sha)) throw new PanelFailure("bad_request", ["invalid sha"]);
          const run = pullAction === "merge" ? mergePull : pullAction === "close" ? closePull : updatePull;
          return jsonResponse(200, await run(pullCtx(s), pullNumber, sha));
        };
      }
      switch (path) {
        case PANEL_SESSION_PATH:
          return async (s) => jsonResponse(200, { login: s.login, avatarUrl: s.avatarUrl } satisfies PanelSession);
        case PANEL_STATE_PATH:
          return async (s) =>
            jsonResponse(200, await loadState(repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository), instance, () => new Date(now())));
        case PANEL_DEPLOYS_PATH:
          return async (s) =>
            jsonResponse(
              200,
              await loadDeploys(
                repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository),
                snapshot.revision,
                new URL(request.url).searchParams.get("sha"),
              ),
            );
        case PANEL_CHANGES_PATH:
          return async (s) => {
            const change = parseChange(await readBody(request));
            const result = await applyChange(
              {
                api: repoApi(createGithub(fetchImpl, s.accessToken, api), instance.repository),
                instance,
                login: s.login,
                now,
              },
              change,
            );
            return jsonResponse(200, result);
          };
        default:
          return undefined;
      }
    })();
    if (!route) return fail("not_found");
    const expected = path === PANEL_CHANGES_PATH || pullAction ? "POST" : "GET";
    if (request.method !== expected && !(expected === "GET" && request.method === "HEAD")) {
      return fail("method_not_allowed", { Allow: expected === "GET" ? "GET, HEAD" : "POST" });
    }
    if (expected === "POST" && !csrfOk(request)) return fail("forbidden");
    const key = await importSessionKey(secret(SECRET_SESSION_KEY));
    const app = githubApp(secret);
    if (!key || !app) return fail("not_configured");
    const cookie = readCookie(request.headers.get("Cookie"), SESSION_COOKIE);
    const stored = cookie ? await openSession(key, cookie) : undefined;
    const signedOut = (): Response => errorResponse(new PanelFailure("unauthorized"), cookie ? [clearSessionCookie()] : []);
    if (!stored) return signedOut();
    const fresh = await ensureFresh(fetchImpl, app, stored, now(), web);
    if (!fresh) return signedOut();
    const cookies = fresh.changed ? [await sealSession(key, fresh.session)] : [];
    try {
      const res = await route(fresh.session);
      for (const c of cookies) res.headers.append("Set-Cookie", c);
      return request.method === "HEAD" ? new Response(null, { status: res.status, headers: res.headers }) : res;
    } catch (error) {
      const failure = githubFailure(error);
      // GitHub no longer accepts the token (revoked, or the app was uninstalled): the session is over.
      if (failure.code === "unauthorized") return errorResponse(failure, [clearSessionCookie()]);
      return errorResponse(failure, cookies);
    }
  }
  return {
    async handle(request, secret) {
      const path = new URL(request.url).pathname;
      if (path === "/" || path.startsWith(PANEL_ASSETS_PREFIX)) return asset(request, path);
      if (path.startsWith(PANEL_AUTH_PREFIX)) {
        if (path === PANEL_LOGIN_PATH) return login(request, secret);
        if (path === PANEL_CALLBACK_PATH) return callback(request, secret);
        if (path === PANEL_LOGOUT_PATH) return logout(request, secret);
        return fail("not_found");
      }
      if (path.startsWith(PANEL_API_PREFIX)) return apiRoute(request, path, secret);
      return fail("not_found");
    },
  };
}
