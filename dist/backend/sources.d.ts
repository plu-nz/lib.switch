import { type AppAuth } from "./auth.js";
export type { AppAuth } from "./auth.js";
export interface SourceRequest {
    project: string;
    environment: string;
    /** The validators of the last good body; sent as `If-None-Match`. */
    etag: string | undefined;
    signal: AbortSignal;
    fetch: typeof fetch;
}
export type SourceResult = {
    kind: "ok";
    text: string;
    etag: string | undefined;
    pollMs: number | undefined;
} | {
    kind: "notModified";
    pollMs: number | undefined;
} | {
    kind: "error";
    reason: string;
    retryAfterMs: number | undefined;
};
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
/** `retry-after` (seconds or an HTTP date), `x-ratelimit-reset` (epoch seconds), else a secondary-limit default. */
export declare function retryDelay(response: Response, nowMs: number): number | undefined;
export interface ServerSourceOptions {
    /** The instance origin, for example `https://switch.example.com`. */
    url: string;
    /** A server token (`sws_...`), or a function that returns one. */
    token: TokenSupplier;
}
/** Reads `GET <url>/v1/rules` with a server token. The token chooses the project and environment. */
export declare function fromServer(options: ServerSourceOptions): ServerSource;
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
export declare function fromGitHub(options: GitHubSourceOptions): GitHubSource;
