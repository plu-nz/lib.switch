import { parseSnapshot, type PanelOptions } from "../../server/index.js";
import { githubAuthFromEnv, type AppAuth, type Fetch } from "./github.js";
import { fetchBranchFile } from "./github.js";
export { parseSnapshot, fetchBranchFile, githubAuthFromEnv };
export type { AppAuth, BranchFileRequest, BranchFileResult, Fetch } from "./github.js";
export type { PanelAsset, PanelAssets, PanelOptions } from "../../server/index.js";
export type { Snapshot, SwitchEnv } from "../../contract.js";
type Env = Record<string, string | undefined>;
/** Where the snapshot comes from. A file or a GitHub branch is polled; a snapshot object is fixed. */
export type SnapshotSource = {
    file: string;
} | {
    github: {
        /** `owner/name`. */
        repository: string;
        /** Default `switch-snapshot`. */
        branch?: string;
        /**
         * Reads `snapshot.json` from the branch with this token (contents read is enough). Default: the
         * environment (`SWITCH_GITHUB_TOKEN`, or the App variables, see `githubAuthFromEnv`); none for a public repository.
         */
        token?: string;
        /** Or a read-only GitHub App; the installation token is created and refreshed. Not with `token`. */
        app?: AppAuth;
        fetch?: Fetch;
        apiBase?: string;
    };
} | {
    snapshot: unknown;
};
export interface SwitchNodeOptions {
    source: SnapshotSource;
    /** Where secrets are read from. Default: `process.env`, read at every request. */
    env?: Env;
    /** Turns the panel on, as on Cloudflare. */
    panel?: PanelOptions;
    /** Poll period in milliseconds for the file and GitHub sources; 0 turns polling off. Default 30000. */
    pollIntervalMs?: number;
    /** Called when a refresh fails; the last good snapshot stays live. Default: one line on stderr. */
    onError?: (error: Error) => void;
    /** Used by `listen()`. Default port 8787, host `127.0.0.1`. */
    port?: number;
    hostname?: string;
}
export interface SwitchNodeServer {
    /** Answers one request with the current snapshot. `env` replaces the secrets source for this call (tests). */
    fetch(request: Request, env?: Env): Promise<Response>;
    /** Revision of the snapshot being served. */
    revision(): string;
    /** Polls the source once; true when a new snapshot went live. Never throws; failures go to `onError`. */
    refresh(): Promise<boolean>;
    /** Starts the HTTP server and the poll timer. */
    listen(): Promise<{
        port: number;
        hostname: string;
    }>;
    /** Stops polling and the HTTP server. */
    close(): Promise<void>;
}
export declare const SNAPSHOT_FILE = "snapshot.json";
/**
 * Builds the Switch server for Node on `@hono/node-server`. Secrets (`SWITCH_TOKEN_<P>_<E>`,
 * `SWITCH_SERVER_TOKEN_<P>_<E>`, and the panel's) come from `process.env`. The snapshot is read at
 * start (a failure throws) and then polled: a changed snapshot goes live without a restart, and a
 * failed or invalid one leaves the last good snapshot in place. The panel is optional.
 * With a fixed `{ snapshot }` source the server is returned at once; a file or GitHub source is read
 * first, so the call returns a promise.
 */
export declare function createSwitchNodeServer(options: SwitchNodeOptions & {
    source: {
        snapshot: unknown;
    };
}): SwitchNodeServer;
export declare function createSwitchNodeServer(options: SwitchNodeOptions): Promise<SwitchNodeServer>;
