/**
 * Where a backend reads its rules: the Switch server (`/v1/rules`) or the snapshot branch on GitHub.
 * Runtime-neutral: only `fetch` and WebCrypto. A source performs one conditional request per call and
 * reports what happened; the backend decides what to keep and when to ask again.
 */
import { DEFAULT_SNAPSHOT_BRANCH, REPOSITORY_RE, RULES_PATH } from "../contract.js";
import {
  importKey,
  installationTokenIsFresh,
  signJwt,
  type AppAuth,
  type InstallationToken,
} from "./auth.js";

export type { AppAuth } from "./auth.js";

export interface SourceRequest {
  project: string;
  environment: string;
  /** The validators of the last good body; sent as `If-None-Match`. */
  etag: string | undefined;
  signal: AbortSignal;
  fetch: typeof fetch;
}

export type SourceResult =
  | { kind: "ok"; text: string; etag: string | undefined; pollMs: number | undefined }
  | { kind: "notModified"; pollMs: number | undefined }
  | { kind: "error"; reason: string; retryAfterMs: number | undefined };

interface SourceBase {
  load(request: SourceRequest): Promise<SourceResult>;
}
export interface GitHubSource extends SourceBase {
  readonly kind: "github";
}
export interface ServerSource extends SourceBase {
  readonly kind: "server";
}
export type SwitchSource = GitHubSource | ServerSource;

type TokenSupplier = string | (() => string | Promise<string>);

/** Secondary rate limits ask for at least a minute. */
const SECONDARY_LIMIT_MS = 60_000;

class SourceError extends Error {
  constructor(
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

async function resolveToken(token: TokenSupplier): Promise<string> {
  const value = typeof token === "function" ? await token() : token;
  if (typeof value !== "string" || value === "") throw new SourceError("no token");
  return value;
}

function seconds(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value.trim())) return undefined;
  return Number(value) * 1000;
}

/** `retry-after` (seconds or an HTTP date), `x-ratelimit-reset` (epoch seconds), else a secondary-limit default. */
export function retryDelay(response: Response, nowMs: number): number | undefined {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter !== null) {
    const delta = seconds(retryAfter);
    if (delta !== undefined) return delta;
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(0, date - nowMs);
  }
  const limited = response.status === 403 || response.status === 429;
  if (limited && response.headers.get("x-ratelimit-remaining") === "0") {
    const reset = seconds(response.headers.get("x-ratelimit-reset"));
    if (reset !== undefined) return Math.max(0, reset - nowMs);
  }
  if (limited) return SECONDARY_LIMIT_MS;
  return undefined;
}

async function interpret(response: Response, nowMs: number): Promise<SourceResult> {
  const pollMs = seconds(response.headers.get("x-poll-interval"));
  if (response.status === 304) return { kind: "notModified", pollMs };
  if (response.status === 200) {
    return { kind: "ok", text: await response.text(), etag: response.headers.get("etag") ?? undefined, pollMs };
  }
  void response.body?.cancel().catch(() => undefined);
  return { kind: "error", reason: `HTTP ${response.status}`, retryAfterMs: retryDelay(response, nowMs) };
}

function failure(error: unknown): SourceResult {
  if (error instanceof SourceError) return { kind: "error", reason: error.message, retryAfterMs: error.retryAfterMs };
  return { kind: "error", reason: error instanceof Error ? error.message : "request failed", retryAfterMs: undefined };
}

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export interface ServerSourceOptions {
  /** The instance origin, for example `https://switch.example.com`. */
  url: string;
  /** A server token (`sws_...`), or a function that returns one. */
  token: TokenSupplier;
}

/** Reads `GET <url>/v1/rules` with a server token. The token chooses the project and environment. */
export function fromServer(options: ServerSourceOptions): ServerSource {
  const base = withoutTrailingSlash(options.url);
  return {
    kind: "server",
    async load(request) {
      try {
        const headers: Record<string, string> = {
          authorization: `Bearer ${await resolveToken(options.token)}`,
          accept: "application/json",
        };
        if (request.etag !== undefined) headers["if-none-match"] = request.etag;
        const response = await request.fetch(`${base}${RULES_PATH}`, { headers, signal: request.signal });
        return await interpret(response, Date.now());
      } catch (error) {
        return failure(error);
      }
    },
  };
}

export interface GitHubSourceOptions {
  /** `owner/name` of the instance repository. */
  repository: string;
  /** The snapshot branch; default `switch-snapshot`. */
  branch?: string;
  /** A token with read-only Contents on the repository (a string, or a function for rotation). */
  token?: TokenSupplier;
  /** Or a read-only backend GitHub App; the installation token is created and refreshed here. */
  app?: AppAuth;
  /** Default `https://api.github.com`; for GitHub Enterprise Server. */
  apiUrl?: string;
  /** Anonymous reads, for a public repository. Mutually exclusive with `token` and `app`. */
  public?: boolean;
  /** Reads this file of the branch instead of `<project>/<environment>.json` (the Node runtime reads `snapshot.json`). */
  path?: string;
}

/**
 * Reads `<project>/<environment>.json` from the snapshot branch through the contents API, raw.
 * Conditional requests that answer 304 do not count against the rate limit.
 */
export function fromGitHub(options: GitHubSourceOptions): GitHubSource {
  if (!REPOSITORY_RE.test(options.repository)) {
    throw new Error(`switch backend: repository "${options.repository}" must be owner/name`);
  }
  const anonymous = options.public === true;
  if ([options.token !== undefined, options.app !== undefined, anonymous].filter(Boolean).length !== 1) {
    throw new Error("switch backend: give exactly one of token or app");
  }
  const api = withoutTrailingSlash(options.apiUrl ?? "https://api.github.com");
  const branch = options.branch ?? DEFAULT_SNAPSHOT_BRANCH;
  const app = options.app;
  let key: Promise<CryptoKey> | undefined;
  let installationId: string | undefined = app?.installationId === undefined ? undefined : String(app.installationId);
  let cached: InstallationToken | undefined;
  let pending: Promise<string> | undefined;

  const github = (path: string, request: SourceRequest, token: string, init: RequestInit = {}): Promise<Response> =>
    request.fetch(`${api}${path}`, {
      ...init,
      signal: request.signal,
      headers: {
        ...(token === "" ? {} : { authorization: `Bearer ${token}` }),
        "x-github-api-version": "2022-11-28",
        "user-agent": "plunz-switch-backend",
        ...((init.headers as Record<string, string> | undefined) ?? {}),
      },
    });

  async function mintInstallationToken(request: SourceRequest): Promise<string> {
    if (app === undefined) throw new SourceError("no app");
    key ??= importKey(app.privateKey);
    let jwt: string;
    try {
      jwt = await signJwt(await key, app.appId, Date.now());
    } catch (error) {
      key = undefined;
      throw new SourceError(error instanceof Error ? error.message : "cannot sign the App JWT");
    }
    if (installationId === undefined) {
      const found = await github(`/repos/${options.repository}/installation`, request, jwt);
      if (found.status !== 200) {
        throw new SourceError(`installation lookup: HTTP ${found.status}`, retryDelay(found, Date.now()));
      }
      const body = (await found.json()) as { id?: unknown };
      if (typeof body.id !== "number" && typeof body.id !== "string") throw new SourceError("installation lookup: no id");
      installationId = String(body.id);
    }
    const name = options.repository.split("/")[1] ?? "";
    const created = await github(`/app/installations/${installationId}/access_tokens`, request, jwt, {
      method: "POST",
      headers: { accept: "application/vnd.github+json", "content-type": "application/json" },
      body: JSON.stringify({ repositories: [name], permissions: { contents: "read" } }),
    });
    if (created.status !== 201 && created.status !== 200) {
      throw new SourceError(`installation token: HTTP ${created.status}`, retryDelay(created, Date.now()));
    }
    const body = (await created.json()) as { token?: unknown; expires_at?: unknown };
    const expiresAt = typeof body.expires_at === "string" ? Date.parse(body.expires_at) : Number.NaN;
    if (typeof body.token !== "string" || body.token === "") throw new SourceError("installation token: no token");
    // Without a usable expiry, assume the documented one hour.
    cached = { token: body.token, expiresAt: Number.isNaN(expiresAt) ? Date.now() + 3_600_000 : expiresAt };
    return cached.token;
  }

  async function accessToken(request: SourceRequest): Promise<string> {
    if (anonymous) return "";
    if (options.token !== undefined) return resolveToken(options.token);
    if (installationTokenIsFresh(cached, Date.now())) return (cached as InstallationToken).token;
    pending ??= mintInstallationToken(request).finally(() => {
      pending = undefined;
    });
    return pending;
  }

  return {
    kind: "github",
    async load(request) {
      const file =
        options.path === undefined
          ? `${request.project}/${request.environment}.json`
          : options.path.split("/").map(encodeURIComponent).join("/");
      const path = `/repos/${options.repository}/contents/${file}?ref=${encodeURIComponent(branch)}`;
      try {
        for (let attempt = 0; ; attempt += 1) {
          const token = await accessToken(request);
          const headers: Record<string, string> = { accept: "application/vnd.github.raw+json" };
          if (request.etag !== undefined) headers["if-none-match"] = request.etag;
          const response = await github(path, request, token, { headers });
          if (response.status === 401 && app !== undefined && attempt === 0) {
            cached = undefined; // revoked or expired early: mint a new one, once
            void response.body?.cancel().catch(() => undefined);
            continue;
          }
          return await interpret(response, Date.now());
        }
      } catch (error) {
        return failure(error);
      }
    },
  };
}
