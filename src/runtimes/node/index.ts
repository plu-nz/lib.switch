/// <reference types="node" />
import { serve } from "@hono/node-server";
import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { SwitchEnv } from "../../contract.js";
import { errorResponse, safePath } from "../../server/http.js";
import { createSwitchApp, parseSnapshot, type PanelOptions } from "../../server/index.js";
import { backoffDelay } from "../../backend/backoff.js";
import { createBranchFileReader, GitHubReadError, githubAuthFromEnv, type AppAuth, type Fetch } from "./github.js";
import { fetchBranchFile } from "./github.js";
export { parseSnapshot, fetchBranchFile, githubAuthFromEnv };
export type { AppAuth, BranchFileRequest, BranchFileResult, Fetch } from "./github.js";
export type { PanelAsset, PanelAssets, PanelOptions } from "../../server/index.js";
export type { Snapshot, SwitchEnv } from "../../contract.js";

type Env = Record<string, string | undefined>;

/** Where the snapshot comes from. A file or a GitHub branch is polled; a snapshot object is fixed. */
export type SnapshotSource =
  | { file: string }
  | {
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
    }
  | { snapshot: unknown };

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
  listen(): Promise<{ port: number; hostname: string }>;
  /** Stops polling and the HTTP server. */
  close(): Promise<void>;
}

const DEFAULT_BRANCH = "switch-snapshot";
export const SNAPSHOT_FILE = "snapshot.json";

/** One read of the source: the new text, or `undefined` when nothing changed. */
type Reader = () => string | undefined | Promise<string | undefined>;
function makeReader(source: SnapshotSource, env: Env): Reader {
  if ("file" in source) {
    let last: string | undefined;
    return async () => {
      const text = await readFile(source.file, "utf8");
      if (text === last) return undefined;
      last = text;
      return text;
    };
  }
  if ("github" in source) {
    const g = source.github;
    if (g.token !== undefined && g.app !== undefined) throw new Error("switch: give one of token or app, not both");
    const auth = g.token !== undefined || g.app !== undefined ? { token: g.token, app: g.app } : githubAuthFromEnv(env);
    const reader = createBranchFileReader({
      repository: g.repository,
      branch: g.branch ?? DEFAULT_BRANCH,
      path: SNAPSHOT_FILE,
      ...auth,
      fetch: g.fetch,
      apiBase: g.apiBase,
    });
    let etag: string | undefined;
    return async () => {
      const result = await reader.read(etag);
      if (result.status === "unchanged") return undefined;
      etag = result.etag;
      return result.text;
    };
  }
  let done = false;
  return () => {
    if (done) return undefined;
    done = true;
    return JSON.stringify(source.snapshot);
  };
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/**
 * Builds the Switch server for Node on `@hono/node-server`. Secrets (`SWITCH_TOKEN_<P>_<E>`,
 * `SWITCH_SERVER_TOKEN_<P>_<E>`, and the panel's) come from `process.env`. The snapshot is read at
 * start (a failure throws) and then polled: a changed snapshot goes live without a restart, and a
 * failed or invalid one leaves the last good snapshot in place. The panel is optional.
 * With a fixed `{ snapshot }` source the server is returned at once; a file or GitHub source is read
 * first, so the call returns a promise.
 */
export function createSwitchNodeServer(options: SwitchNodeOptions & { source: { snapshot: unknown } }): SwitchNodeServer;
export function createSwitchNodeServer(options: SwitchNodeOptions): Promise<SwitchNodeServer>;
export function createSwitchNodeServer(options: SwitchNodeOptions): SwitchNodeServer | Promise<SwitchNodeServer> {
  const baseEnv = options.env;
  const read = makeReader(options.source, baseEnv ?? process.env);
  const first = read();
  return first instanceof Promise ? first.then((text) => assemble(options, read, text as string)) : assemble(options, read, first as string);
}

function assemble(options: SwitchNodeOptions, read: Reader, firstText: string): SwitchNodeServer {
  const baseEnv = options.env;
  const onError =
    options.onError ?? ((e: Error) => void process.stderr.write(`switch: snapshot refresh failed: ${e.message}\n`));
  const build = (text: string) => {
    const value: unknown = JSON.parse(text);
    return {
      app: createSwitchApp(value, {
        secret: (name, c) => (c.env as SwitchEnv | undefined)?.[name],
        ...(options.panel ? { panel: options.panel } : {}),
      }),
      revision: parseSnapshot(value).revision,
    };
  };

  let current = build(firstText);
  let polling: Promise<boolean> | undefined;
  // Consecutive failed polls and the wait GitHub asked for; they set the next poll delay.
  let failures = 0;
  let retryAfterMs: number | undefined;

  const refresh = (): Promise<boolean> =>
    (polling ??= (async () => {
      try {
        const text = await read();
        failures = 0;
        if (text === undefined) return false;
        current = build(text);
        return true;
      } catch (error) {
        failures += 1;
        retryAfterMs = error instanceof GitHubReadError ? error.retryAfterMs : undefined;
        onError(toError(error));
        return false;
      } finally {
        polling = undefined;
      }
    })());

  const fetchRequest = async (request: Request, env?: Env): Promise<Response> => {
    try {
      return await current.app.fetch(request, (env ?? baseEnv ?? process.env) as SwitchEnv);
    } catch {
      return errorResponse("internal", safePath(request));
    }
  };

  let server: Server | undefined;
  let timer: NodeJS.Timeout | undefined;
  let closed = false;
  return {
    fetch: fetchRequest,
    revision: () => current.revision,
    refresh,
    listen() {
      return new Promise((resolve, reject) => {
        const hostname = options.hostname ?? "127.0.0.1";
        const s = serve({ fetch: (request) => fetchRequest(request), port: options.port ?? 8787, hostname }) as Server;
        s.once("error", reject);
        s.once("listening", () => {
          server = s;
          closed = false;
          const interval = options.pollIntervalMs ?? 30_000;
          if (interval > 0 && !("snapshot" in options.source)) {
            // After a failure the next poll waits longer: exponential up to five minutes, or what GitHub asked for.
            const next = (): void => {
              if (closed) return;
              const delay = failures === 0 ? interval : backoffDelay(failures, interval, retryAfterMs);
              timer = setTimeout(() => void refresh().finally(next), delay);
              timer.unref();
            };
            next();
          }
          resolve({ port: (s.address() as AddressInfo).port, hostname });
        });
      });
    },
    close() {
      closed = true;
      if (timer) clearTimeout(timer);
      timer = undefined;
      const s = server;
      server = undefined;
      if (!s) return Promise.resolve();
      return new Promise((resolve) => {
        s.close(() => resolve());
        s.closeAllConnections();
      });
    },
  };
}
