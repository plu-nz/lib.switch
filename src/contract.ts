/**
 * Shared contract between the compiler, the Worker, and the SDK.
 * The authoritative description is docs/contract.md; keep both in sync.
 */

// ---- Names -----------------------------------------------------------------

export const PROJECT_RE = /^[a-z][a-z0-9]{0,30}$/;
export const ENVIRONMENT_RE = /^[a-z][a-z0-9]{0,30}$/;
export const FLAG_RE = /^[a-z][a-z0-9_]{0,62}$/;
/** Rollout key: 1 to 128 printable ASCII characters (no space, no control). */
export const KEY_RE = /^[\x21-\x7E]{1,128}$/;
/** `swt_` followed by 32 random bytes in base64url (43 characters). */
export const TOKEN_RE = /^swt_[A-Za-z0-9_-]{43}$/;

/** Revision: a 40-hex commit, or "local". */
export const REVISION_RE = /^(?:[0-9a-f]{40}|local)$/;

/** Environment names that cannot be used because they clash with flag fields. */
export const RESERVED_ENVIRONMENTS: readonly string[] = ["description"];

export const MAX_FLAGS_PER_PROJECT = 200;
export const MAX_DESCRIPTION_LENGTH = 300;

// ---- Snapshot --------------------------------------------------------------

export const SNAPSHOT_SCHEMA_VERSION = 1;
export const SNAPSHOT_PATH = ".switch/snapshot.json";
/** Revision used when no commit can be determined. */
export const LOCAL_REVISION = "local";

export interface FlagState {
  enabled: boolean;
  /** Integer 0 to 100. */
  rollout: number;
}

/** Flag name to state, for one project and environment. */
export type EnvironmentFlags = Record<string, FlagState>;

export interface ProjectSnapshot {
  environments: Record<string, EnvironmentFlags>;
}

export interface Snapshot {
  schemaVersion: typeof SNAPSHOT_SCHEMA_VERSION;
  /** 40-hex commit, or "local". */
  revision: string;
  projects: Record<string, ProjectSnapshot>;
}

// ---- HTTP API --------------------------------------------------------------

export const API_ORIGIN = "https://switch.plu.nz";
export const FLAGS_PATH = "/v1/flags";
export const HEALTH_PATH = "/healthz";

export const HEADER_KEY = "X-Switch-Key";
export const CACHE_CONTROL_OK = "private, no-cache";
export const CACHE_CONTROL_ERROR = "no-store";
export const VARY = "Authorization, X-Switch-Key";
export const CONTENT_TYPE_JSON = "application/json; charset=utf-8";
export const CORS_MAX_AGE_SECONDS = 7200;
export const CORS_ALLOW_HEADERS = "authorization, x-switch-key, if-none-match";
export const CORS_EXPOSE_HEADERS = "etag";

export type ErrorCode =
  | "invalid_key"
  | "unauthorized"
  | "not_found"
  | "method_not_allowed"
  | "internal";

export const ERROR_STATUS: Record<ErrorCode, number> = {
  invalid_key: 400,
  unauthorized: 401,
  not_found: 404,
  method_not_allowed: 405,
  internal: 500,
};

/** Body of a 200 from GET /v1/flags. Never contains project, environment, or rules. */
export interface FlagsResponse {
  flags: Record<string, boolean>;
  revision: string;
}

export interface HealthResponse {
  ok: true;
  revision: string;
}

export interface ErrorResponse {
  error: ErrorCode;
}

// ---- Tokens ----------------------------------------------------------------

/** Worker secret name for a project and environment, e.g. SWITCH_TOKEN_STOCK_PROD. */
export function tokenSecretName(project: string, environment: string): string {
  return `SWITCH_TOKEN_${project.toUpperCase()}_${environment.toUpperCase()}`;
}

// ---- Worker factory (types only; implemented in the Worker front) ----------

/** Worker bindings: one secret per token, value = lowercase hex SHA-256 of the token. */
export type SwitchEnv = Record<string, string | undefined>;

export interface SwitchWorker {
  fetch(request: Request, env: SwitchEnv): Promise<Response>;
}

// ---- Client SDK (types only; implemented in the SDK front) -----------------

export const DEFAULT_URL = API_ORIGIN;
export const DEFAULT_POLL_MS = 30_000;
export const DEFAULT_KEY_STORAGE_NAME = "plunz_switch_key";
export const CACHE_STORAGE_NAME = "plunz_switch_cache";

export interface SwitchCache {
  /** First 32 hex characters of SHA-256(url + "\n" + token); entries with another value are ignored. */
  fingerprint: string;
  etag: string;
  flags: Record<string, boolean>;
  revision: string;
}

export interface SwitchClientOptions<D extends Record<string, boolean>> {
  /** Default "https://switch.plu.nz". */
  url?: string;
  /** When absent the client returns defaults only and never calls fetch. */
  token?: string;
  /** Mandatory local defaults; every flag the app reads must be listed. */
  defaults: D;
  /**
   * Default: a random UUID stored at "plunz_switch_key". A function is called
   * before every request; an error or a value that is not a valid rollout key
   * means no key is sent for that request.
   */
  key?: string | (() => string | Promise<string>);
  /** Default: localStorage when available, otherwise memory. null disables persistence. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /** Default 30_000. */
  pollMs?: number;
  fetch?: typeof fetch;
}

export interface SwitchClient<D extends Record<string, boolean>> {
  get<K extends keyof D>(k: K): boolean;
  subscribe(fn: () => void): () => void;
  ready: Promise<void>;
  refresh(): Promise<void>;
  close(): void;
}
