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
/** Server token for `/v1/rules`: `sws_` followed by 32 random bytes in base64url. Never accepted on `/v1/flags`. */
export declare const SERVER_TOKEN_RE: RegExp;
/** Key in an allow or deny list: a rollout key without `@`, so an e-mail address is never stored by accident. */
export declare const LIST_KEY_RE: RegExp;
export declare const MAX_LIST_KEYS = 500;
/** Revision: a 40-hex commit, or "local". */
export declare const REVISION_RE: RegExp;
/**
 * Environment names that cannot be used because they clash with flag-level keys. `description`,
 * `lifetime` and `expires` are flag fields since 0.8; `type`, `variants` and `off` are the flag
 * fields of multivariate flags (0.9). All six were reserved in 0.8, so 0.9 adds no second breaking change.
 */
export declare const RESERVED_ENVIRONMENTS: readonly string[];
/** Flag types: `boolean` (the default) and the multivariate ones. */
export declare const FLAG_TYPES: readonly string[];
export declare const MULTIVARIATE_TYPES: readonly string[];
/** Variant names. */
export declare const VARIANT_RE: RegExp;
export declare const MIN_VARIANTS = 2;
export declare const MAX_VARIANTS = 20;
/** A string variant: at most this many characters (code points). */
export declare const MAX_STRING_VARIANT_LENGTH = 1000;
/** A JSON variant: at most this many bytes in compact UTF-8 form. */
export declare const MAX_JSON_VARIANT_BYTES = 4096;
/** All variant values of one project file, compact UTF-8 bytes. Keeps the snapshot bundled into a Worker small. */
export declare const MAX_VARIANT_BYTES_PER_PROJECT: number;
/** Segment names follow the flag pattern. */
export declare const SEGMENT_RE: RegExp;
/** A segment reference in `allow` or `deny`: `@` plus a segment name. */
export declare const SEGMENT_REF_RE: RegExp;
export declare const FLAG_LIFETIMES: readonly string[];
/** `expires`: a calendar date, checked for existence by the compiler. */
export declare const EXPIRES_RE: RegExp;
export declare const MAX_FLAGS_PER_PROJECT = 200;
export declare const MAX_DESCRIPTION_LENGTH = 300;
/** Written by the compiler. Version 2 adds the optional `allow` and `deny` key lists to a state. */
export declare const SNAPSHOT_SCHEMA_VERSION = 2;
/** Written instead of 2 only when the instance has at least one multivariate flag (0.9). */
export declare const SNAPSHOT_SCHEMA_VERSION_MULTIVARIATE = 3;
/** Versions `parseSnapshot` accepts. */
export declare const SUPPORTED_SNAPSHOT_VERSIONS: readonly number[];
export declare const SNAPSHOT_PATH = ".switch/snapshot.json";
/** Revision used when no commit can be determined. */
export declare const LOCAL_REVISION = "local";
export interface FlagState {
    enabled: boolean;
    /** Integer 0 to 100. */
    rollout: number;
    /** Keys that always get the flag (when enabled and not denied). Snapshot version 2; written only when non-empty. */
    allow?: string[];
    /** Keys that never get the flag. Snapshot version 2; written only when non-empty. */
    deny?: string[];
}
export type JsonValue = null | boolean | number | string | JsonValue[] | {
    [key: string]: JsonValue;
};
export type JsonObject = {
    [key: string]: JsonValue;
};
export type JsonArray = JsonValue[];
/** What a flag evaluates to: a boolean, or the value of a variant (never `null`). */
export type FlagValue = boolean | string | number | JsonObject | JsonArray;
/**
 * The state of a multivariate flag in an environment (snapshot version 3 and the rules document).
 * Self-contained: it repeats the flag's `type`, `variants` and `off`. Member order in the text is
 * `type`, `variants`, `off`, `enabled`, `serve`, `split`, `targets`; every map is sorted by key.
 */
export interface MultivariateState {
    type: "string" | "number" | "json";
    /** 2 to 20 named values, all of `type`. */
    variants: Record<string, JsonValue>;
    /** Variant served when the flag is disabled (and without a key under a split). */
    off: string;
    enabled: boolean;
    /** The variant every key gets, when no `split` is set. */
    serve?: string;
    /** Variant name to integer weight 0 to 100; the weights sum to 100. */
    split?: Record<string, number>;
    /** Variant name to the keys that always get it; written only when non-empty. */
    targets?: Record<string, string[]>;
}
/** Flag name to state, for one project and environment. A state with a `type` member is multivariate. */
export type EnvironmentFlags = Record<string, FlagState | MultivariateState>;
export interface ProjectSnapshot {
    environments: Record<string, EnvironmentFlags>;
}
export interface Snapshot {
    schemaVersion: 1 | typeof SNAPSHOT_SCHEMA_VERSION | typeof SNAPSHOT_SCHEMA_VERSION_MULTIVARIATE;
    /** 40-hex commit, or "local". */
    revision: string;
    projects: Record<string, ProjectSnapshot>;
}
export declare const FLAGS_PATH = "/v1/flags";
/** Backends only: the rules of one project and environment, with a server token. */
export declare const RULES_PATH = "/v1/rules";
export declare const HEALTH_PATH = "/healthz";
/** Answer 404 not_found unless the instance enables the panel ("/" and "/panel/" are then the panel). */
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
    flags: Record<string, FlagValue>;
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
/** Worker secret name of a server token, e.g. SWITCH_SERVER_TOKEN_STOCK_PROD. */
export declare function serverTokenSecretName(project: string, environment: string): string;
export declare const RULES_SCHEMA_VERSION = 1;
export interface RulesFlag {
    enabled: boolean;
    rollout: number;
    allow?: string[];
    deny?: string[];
}
/** `GET /v1/rules` and `<project>/<env>.json` on the snapshot branch. No descriptions. */
export interface RulesDocument {
    schemaVersion: typeof RULES_SCHEMA_VERSION;
    revision: string;
    project: string;
    environment: string;
    flags: Record<string, RulesFlag>;
    /** Multivariate flags (0.9), after `flags`; absent when the environment has none. A name is never in both. */
    multivariate?: Record<string, MultivariateState>;
}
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
    flags: Record<string, FlagValue>;
    revision: string;
}
export interface SwitchClientOptions<D extends Record<string, FlagValue>> {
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
export interface SwitchClient<D extends Record<string, FlagValue>> {
    /** The server's value when its kind matches the default's (boolean, string, number, array or object); the default otherwise. */
    get<K extends keyof D>(k: K): D[K];
    subscribe(fn: () => void): () => void;
    ready: Promise<void>;
    refresh(): Promise<void>;
    close(): void;
}
export declare const CONFIG_FILE = "switch.config.yaml";
export declare const CONFIG_VERSION = 1;
export declare const CONFIG_RUNTIMES: readonly string[];
/** Branch the snapshot is published to; no slash, so it is safe in paths and workflow expressions. */
export declare const SNAPSHOT_BRANCH_RE: RegExp;
export declare const DEFAULT_SNAPSHOT_BRANCH = "switch-snapshot";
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
    /** `node`: the adopter runs the library or image; `none`: backends only, no flag server and no panel. */
    runtime: "cloudflare" | "node" | "none";
    /** Branch that `instance-publish.yml` commits the snapshot layout to. Absent: no publishing. */
    snapshot_branch?: string;
    /** Settings of the Cloudflare runtime; required when `runtime` is "cloudflare", absent otherwise. */
    cloudflare?: {
        worker_name: string;
        /** Name of the GitHub variable that holds the Cloudflare account ID. */
        account_id_var: string;
    };
    environments: Record<string, SwitchConfigEnvironment>;
}
export declare const INSTANCE_PATH = ".switch/instance.json";
export declare const INSTANCE_SCHEMA_VERSION = 1;
/** Written by `switch compile` from switch.config.yaml; read by the panel at runtime. No secrets. */
export interface InstanceData {
    schemaVersion: typeof INSTANCE_SCHEMA_VERSION;
    /** `owner/name` of the instance repository. */
    repository: string;
    /** Public origin of the instance (https, no path). */
    address: string;
    /** Change policy per environment, in the order of switch.config.yaml. */
    environments: Record<string, SwitchConfigEnvironment>;
}
export declare const PANEL_PREFIX = "/panel/";
export declare const PANEL_ASSETS_PREFIX = "/panel/assets/";
export declare const PANEL_AUTH_PREFIX = "/panel/auth/";
export declare const PANEL_API_PREFIX = "/panel/api/";
export declare const PANEL_LOGIN_PATH = "/panel/auth/login";
export declare const PANEL_CALLBACK_PATH = "/panel/auth/callback";
export declare const PANEL_LOGOUT_PATH = "/panel/auth/logout";
export declare const PANEL_SESSION_PATH = "/panel/api/session";
export declare const PANEL_STATE_PATH = "/panel/api/state";
export declare const PANEL_CHANGES_PATH = "/panel/api/changes";
export declare const PANEL_DEPLOYS_PATH = "/panel/api/deploys";
/** Prefix of `GET /panel/api/pulls/<number>` and `POST /panel/api/pulls/<number>/merge|close`. */
export declare const PANEL_PULLS_PREFIX = "/panel/api/pulls/";
/** Header every state-changing panel request must carry with the value "1". */
export declare const PANEL_HEADER = "X-Switch-Panel";
export declare const SESSION_COOKIE = "switch_session";
export declare const OAUTH_COOKIE = "switch_oauth";
/** Lifetime of the sign-in cookie holding `state` and the PKCE verifier. */
export declare const OAUTH_COOKIE_MAX_AGE_SECONDS = 600;
/** Runtime secrets of the panel, read through the same resolver as the token hashes. */
export declare const SECRET_GITHUB_CLIENT_ID = "SWITCH_GITHUB_CLIENT_ID";
export declare const SECRET_GITHUB_CLIENT_SECRET = "SWITCH_GITHUB_CLIENT_SECRET";
/** 32 random bytes, base64url: the AES-GCM key of the session cookies. */
export declare const SECRET_SESSION_KEY = "SWITCH_SESSION_KEY";
/** Branch every direct commit and pull request targets. */
export declare const MAIN_BRANCH = "main";
/** Directory of the flags files in the repository. */
export declare const FLAGS_DIR = "flags";
/** Label of the pull requests opened by the panel. */
export declare const PR_LABEL = "switch";
export declare const DEPLOY_WORKFLOW = "deploy.yml";
export type PanelErrorCode = "bad_request" | "unauthorized" | "forbidden" | "not_found" | "method_not_allowed" | "conflict" | "branch_protected" | "invalid" | "upstream" | "not_configured" | "internal";
export declare const PANEL_ERROR_STATUS: Record<PanelErrorCode, number>;
/** Body of every panel API error. `problems` accompanies `invalid`; `fallback` accompanies `branch_protected`. */
export interface PanelErrorResponse {
    error: PanelErrorCode;
    problems?: string[];
    fallback?: "pull_request";
}
/** `GET /panel/api/session` */
export interface PanelSession {
    login: string;
    avatarUrl: string;
}
/** A state as the panel shows it: the key lists are counted, never sent. They are edited in YAML. */
export interface PanelFlagState {
    enabled: boolean;
    rollout: number;
    /** Number of distinct keys in `allow` after expanding segments; absent when the list is empty. */
    allow?: number;
    /** Number of distinct keys in `deny` after expanding segments; absent when the list is empty. */
    deny?: number;
    /** Names of the segments referenced in `allow` (sorted, without `@`); absent when there are none. */
    allowSegments?: string[];
    /** Names of the segments referenced in `deny` (sorted, without `@`); absent when there are none. */
    denySegments?: string[];
    /** Multivariate flags: the variant served. Exactly one of `serve` and `split` is present on an enabled state; `rollout` is 100 and unused. */
    serve?: string;
    /** Multivariate flags: weights per variant, summing to 100. */
    split?: Record<string, number>;
    /** Multivariate flags: variant to the keys and `@segment` references written in the file; absent when empty. */
    targets?: Record<string, string[]>;
}
/** A lifecycle finding of a flag, computed from the files on main and the current UTC date. */
export type PanelFinding = "expired" | "ready_to_remove";
export interface PanelFlag {
    description: string;
    /** `string`, `number` or `json`; absent for a boolean flag. */
    type?: "string" | "number" | "json";
    /** Multivariate flags: variant name to value, as written in the file. JSON values are shown read only. */
    variants?: Record<string, JsonValue>;
    /** Multivariate flags: the variant served when the flag is off. */
    off?: string;
    /** Absent when the flag is unclassified. */
    lifetime?: "temporary" | "permanent";
    /** `YYYY-MM-DD`; only with `lifetime: temporary`. */
    expires?: string;
    /** Always present; empty when there is nothing to report. */
    findings: PanelFinding[];
    /** Environment to state. */
    states: Record<string, PanelFlagState>;
}
/** A segment as the panel shows it: the keys are counted, never sent. Segments are edited in YAML. */
export interface PanelSegment {
    description: string;
    /** Number of keys. */
    keys: number;
    /** Whether any `allow` or `deny` references it. */
    used: boolean;
}
export interface PanelProject {
    /** Blob SHA of `flags/<project>.yaml` on main; send it back with every change to that file. */
    sha: string;
    environments: string[];
    flags: Record<string, PanelFlag>;
    /** The project's named segments; absent when the file has none. */
    segments?: Record<string, PanelSegment>;
}
export interface PanelPullRequest {
    number: number;
    title: string;
    url: string;
    author: string;
    createdAt: string;
    /** Commit the head branch pointed at when the state was read; send it back to accept, update or discard. */
    sha: string;
    /** True when GitHub reports that the pull request conflicts with `main` (unknown counts as false). */
    conflicting: boolean;
}
/** `GET /panel/api/pulls/<number>`: what accepting the pull request would change. */
export interface PanelPullPreview {
    number: number;
    title: string;
    url: string;
    /** Head commit of the pull request. */
    sha: string;
    /** Flags files the pull request changes, e.g. `flags/stock.yaml`. */
    files: string[];
    /** Environments in which a flag state differs from `main`, in the order of `switch.config.yaml`. */
    environments: string[];
    /** False when GitHub reports a conflict with `main`; null while GitHub is still computing it. */
    mergeable: boolean | null;
}
/** `POST /panel/api/pulls/<number>/merge` and `.../close` body. */
export interface PanelPullAction {
    /** Head commit of the pull request the client showed; a mismatch answers 409 conflict. */
    sha: string;
}
/** 200 from `POST /panel/api/pulls/<number>/merge` or `.../close`. */
export interface PanelPullResult {
    action: "merged" | "closed" | "updated";
    number: number;
    /** New head commit of the pull request branch; present only when updated. */
    sha?: string;
    /** True when a merge first rewrote the branch on top of `main` (the pull request had conflicted). */
    updated?: boolean;
    /** The merge commit on `main`; present only when merged. */
    commit?: {
        sha: string;
        url: string;
    };
}
/** `GET /panel/api/state`: read live from `main`, not from the compiled snapshot. */
export interface PanelState {
    repository: string;
    /** Commit of main the files were read at. */
    revision: string;
    /** Whether the signed-in user may push (and so change anything). */
    canPush: boolean;
    environments: Record<string, SwitchConfigEnvironment>;
    projects: Record<string, PanelProject>;
    /** Flags files on main that do not validate. */
    invalid: {
        file: string;
        problems: string[];
    }[];
    pullRequests: PanelPullRequest[];
}
interface PanelChangeBase {
    project: string;
}
interface PanelFileChange extends PanelChangeBase {
    /** Blob SHA of the file the client based the change on; a mismatch answers 409 conflict. */
    sha: string;
}
/** `POST /panel/api/changes` body: one change per request. */
export type PanelChange = (PanelFileChange & {
    type: "set";
    environment: string;
    flag: string;
    enabled?: boolean;
    rollout?: number;
    /** Multivariate flags: the variant served (replaces a split), or the weights (replaces a serve), and the whole targets map (`{}` removes it). */
    serve?: string;
    split?: Record<string, number>;
    targets?: Record<string, string[]>;
    /** "pull_request" forces a pull request on a direct environment; "emergency_off" commits a turn-off directly. */
    route?: "pull_request" | "emergency_off";
}) | (PanelFileChange & {
    type: "create_flag";
    flag: string;
    description: string;
    lifetime?: "temporary" | "permanent";
    /** `YYYY-MM-DD`; only with `lifetime: "temporary"`. */
    expires?: string;
    /** A string or number flag; needs `variants` and `off`. Absent creates a boolean flag. JSON flags are written in YAML. */
    flagType?: "string" | "number";
    variants?: Record<string, string | number>;
    off?: string;
    states?: Record<string, {
        enabled: boolean;
        rollout?: number;
        serve?: string;
    }>;
    route?: "pull_request";
}) | (PanelFileChange & {
    type: "describe_flag";
    flag: string;
    description: string;
    /** Absent leaves `lifetime` as it is; `null` removes it (and `expires` must go with it). */
    lifetime?: "temporary" | "permanent" | null;
    /** Absent leaves `expires` as it is; `null` removes it. */
    expires?: string | null;
    route?: "pull_request";
}) | (PanelFileChange & {
    type: "delete_flag";
    flag: string;
    route?: "pull_request";
}) | (PanelChangeBase & {
    type: "create_project";
});
/** 200 from `POST /panel/api/changes`. */
export interface PanelChangeResult {
    route: "direct" | "pull_request";
    /** Path of the changed file, e.g. `flags/stock.yaml`. */
    file: string;
    /** Blob SHA of the file after the change (on main for direct, on the branch for a pull request). */
    sha: string;
    commit: {
        sha: string;
        url: string;
    };
    pullRequest?: {
        number: number;
        url: string;
        branch: string;
    };
    /** Set when the flag change went through but `.github/workflows/toggle.yml` could not be updated. */
    warning?: "toggle_workflow";
}
/** `GET /panel/api/deploys?sha=<commit>` */
export interface PanelDeploys {
    sha: string;
    /** True when this Worker's compiled snapshot is that commit. */
    live: boolean;
    run: {
        id: number;
        status: string;
        conclusion: string | null;
        url: string;
        createdAt: string;
    } | null;
}
export {};
