/**
 * Shared contract between the compiler, the Worker, and the SDK.
 * The authoritative description is docs/contract.md; keep both in sync.
 */
export declare const PROJECT_RE: RegExp;
export declare const ENVIRONMENT_RE: RegExp;
export declare const FLAG_RE: RegExp;
/** Rollout key: 1 to 128 printable ASCII characters (no space, no control). */
export declare const KEY_RE: RegExp;
/** `swt_` followed by 32 random bytes in base64url (43 characters). */
export declare const TOKEN_RE: RegExp;
/** Revision: a 40-hex commit, or "local". */
export declare const REVISION_RE: RegExp;
/** Environment names that cannot be used because they clash with flag fields. */
export declare const RESERVED_ENVIRONMENTS: readonly string[];
export declare const MAX_FLAGS_PER_PROJECT = 200;
export declare const MAX_DESCRIPTION_LENGTH = 300;
export declare const SNAPSHOT_SCHEMA_VERSION = 1;
export declare const SNAPSHOT_PATH = ".switch/snapshot.json";
/** Revision used when no commit can be determined. */
export declare const LOCAL_REVISION = "local";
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
export declare const FLAGS_PATH = "/v1/flags";
export declare const HEALTH_PATH = "/healthz";
/** Reserved: the panel (0.3) and the server SDK rules endpoint (0.4). They answer 404 not_found until then. */
export declare const RESERVED_PATHS: readonly string[];
export declare const HEADER_KEY = "X-Switch-Key";
export declare const CACHE_CONTROL_OK = "private, no-cache";
export declare const CACHE_CONTROL_ERROR = "no-store";
export declare const VARY = "Authorization, X-Switch-Key";
export declare const CONTENT_TYPE_JSON = "application/json; charset=utf-8";
export declare const CORS_MAX_AGE_SECONDS = 7200;
export declare const CORS_ALLOW_HEADERS = "authorization, x-switch-key, if-none-match";
export declare const CORS_EXPOSE_HEADERS = "etag";
export type ErrorCode = "invalid_key" | "unauthorized" | "not_found" | "method_not_allowed" | "internal";
export declare const ERROR_STATUS: Record<ErrorCode, number>;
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
/** Worker secret name for a project and environment, e.g. SWITCH_TOKEN_STOCK_PROD. */
export declare function tokenSecretName(project: string, environment: string): string;
/** Worker bindings: one secret per token, value = lowercase hex SHA-256 of the token. */
export type SwitchEnv = Record<string, string | undefined>;
export interface SwitchWorker {
    fetch(request: Request, env: SwitchEnv): Promise<Response>;
}
export declare const DEFAULT_POLL_MS = 30000;
export declare const DEFAULT_KEY_STORAGE_NAME = "plunz_switch_key";
/** Prefix: the entry for a client is stored at `${CACHE_STORAGE_NAME}:${fingerprint}`. */
export declare const CACHE_STORAGE_NAME = "plunz_switch_cache";
export interface SwitchCache {
    etag: string;
    flags: Record<string, boolean>;
    revision: string;
}
export interface SwitchClientOptions<D extends Record<string, boolean>> {
    /** Origin of the Switch instance, e.g. "https://switch.example.com". Required; there is no default. */
    url: string;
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
export declare const CONFIG_FILE = "switch.config.yaml";
export declare const CONFIG_VERSION = 1;
export declare const CONFIG_RUNTIMES: readonly string[];
export declare const CONFIG_CHANGE_MODES: readonly string[];
/** `owner/name` of a GitHub repository. */
export declare const REPOSITORY_RE: RegExp;
/** Cloudflare Worker name. */
export declare const WORKER_NAME_RE: RegExp;
/** Name of a GitHub Actions variable. */
export declare const VARIABLE_NAME_RE: RegExp;
export interface SwitchConfigEnvironment {
    change: "direct" | "pull_request";
    emergency_off: boolean;
}
export interface SwitchConfig {
    version: typeof CONFIG_VERSION;
    repository: string;
    /** Public origin of the instance (https, no path). */
    address: string;
    /** Accepted for a split panel setup; unused until 0.3. */
    panel_address?: string;
    runtime: "cloudflare";
    /** Settings of the Cloudflare runtime; required when `runtime` is "cloudflare". */
    cloudflare: {
        worker_name: string;
        /** Name of the GitHub variable that holds the Cloudflare account ID. */
        account_id_var: string;
    };
    environments: Record<string, SwitchConfigEnvironment>;
}
