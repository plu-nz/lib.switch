import { type AppAuth } from "../../backend/sources.js";
export type { AppAuth };
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export interface BranchFileRequest {
    /** `owner/name`. */
    repository: string;
    branch: string;
    path: string;
    /** A token that can read the repository contents (read-only is enough). Give at most one of `token` and `app`; none reads a public repository. */
    token?: string | undefined;
    /** Or a read-only GitHub App; the installation token is created and refreshed. */
    app?: AppAuth | undefined;
    /** ETag of the last answer; an unchanged file answers `unchanged`. */
    etag?: string | undefined;
    fetch?: Fetch | undefined;
    /** Default `https://api.github.com`. */
    apiBase?: string | undefined;
}
export type BranchFileResult = {
    status: "changed";
    text: string;
    etag: string | undefined;
} | {
    status: "unchanged";
};
/** A failed read. `retryAfterMs` is the wait GitHub asked for (rate limits), when it did. */
export declare class GitHubReadError extends Error {
    readonly retryAfterMs: number | undefined;
    constructor(message: string, retryAfterMs: number | undefined);
}
/** A reader for one file; it keeps the installation token between reads. Pass the last ETag to each `read`. */
export declare function createBranchFileReader(request: Omit<BranchFileRequest, "etag">): {
    read(etag?: string): Promise<BranchFileResult>;
};
export declare function fetchBranchFile(request: BranchFileRequest): Promise<BranchFileResult>;
type Env = Record<string, string | undefined>;
/**
 * The GitHub credentials of an environment: `SWITCH_GITHUB_TOKEN`, or a read-only App from
 * `SWITCH_GITHUB_APP_ID` (the App ID or the client ID), `SWITCH_GITHUB_APP_PRIVATE_KEY` (PEM) or
 * `SWITCH_GITHUB_APP_PRIVATE_KEY_FILE` (a path), and optionally `SWITCH_GITHUB_APP_INSTALLATION_ID`.
 * Both a token and an App is an error; neither means a public repository.
 */
export declare function githubAuthFromEnv(env: Env): {
    token?: string;
    app?: AppAuth;
};
