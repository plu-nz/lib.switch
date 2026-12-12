/// <reference types="node" />
/**
 * Reads one file of a GitHub branch for the Node runtime through the backend SDK's reader
 * (`fromGitHub` in `src/backend`): token or GitHub App authentication, ETag and 304, and the
 * rate-limit waits it reports. No HTTP, JWT or backoff code lives here. Never logs, never puts a
 * credential in an error.
 */
import { readFileSync } from "node:fs";
import { fromGitHub, type AppAuth } from "../../backend/sources.js";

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
export type BranchFileResult = { status: "changed"; text: string; etag: string | undefined } | { status: "unchanged" };

/** A failed read. `retryAfterMs` is the wait GitHub asked for (rate limits), when it did. */
export class GitHubReadError extends Error {
  constructor(
    message: string,
    readonly retryAfterMs: number | undefined,
  ) {
    super(message);
  }
}

const READ_TIMEOUT_MS = 30_000;

/** A reader for one file; it keeps the installation token between reads. Pass the last ETag to each `read`. */
export function createBranchFileReader(request: Omit<BranchFileRequest, "etag">): {
  read(etag?: string): Promise<BranchFileResult>;
} {
  const source = fromGitHub({
    repository: request.repository,
    branch: request.branch,
    path: request.path,
    ...(request.apiBase === undefined ? {} : { apiUrl: request.apiBase }),
    ...(request.app ? { app: request.app } : request.token ? { token: request.token } : { public: true }),
  });
  const doFetch = (request.fetch ?? fetch) as typeof fetch;
  return {
    async read(etag) {
      const result = await source.load({
        project: "",
        environment: "",
        etag,
        signal: AbortSignal.timeout(READ_TIMEOUT_MS),
        fetch: doFetch,
      });
      if (result.kind === "notModified") return { status: "unchanged" };
      if (result.kind === "error") {
        throw new GitHubReadError(
          `GitHub: ${result.reason} for ${request.repository}@${request.branch}:${request.path}`,
          result.retryAfterMs,
        );
      }
      return { status: "changed", text: result.text, etag: result.etag };
    },
  };
}

export async function fetchBranchFile(request: BranchFileRequest): Promise<BranchFileResult> {
  const { etag, ...rest } = request;
  return createBranchFileReader(rest).read(etag);
}

type Env = Record<string, string | undefined>;

/**
 * The GitHub credentials of an environment: `SWITCH_GITHUB_TOKEN`, or a read-only App from
 * `SWITCH_GITHUB_APP_ID` (the App ID or the client ID), `SWITCH_GITHUB_APP_PRIVATE_KEY` (PEM) or
 * `SWITCH_GITHUB_APP_PRIVATE_KEY_FILE` (a path), and optionally `SWITCH_GITHUB_APP_INSTALLATION_ID`.
 * Both a token and an App is an error; neither means a public repository.
 */
export function githubAuthFromEnv(env: Env): { token?: string; app?: AppAuth } {
  const token = env["SWITCH_GITHUB_TOKEN"] || undefined;
  const appId = env["SWITCH_GITHUB_APP_ID"] || undefined;
  const pem = env["SWITCH_GITHUB_APP_PRIVATE_KEY"] || undefined;
  const pemFile = env["SWITCH_GITHUB_APP_PRIVATE_KEY_FILE"] || undefined;
  if (appId === undefined && pem === undefined && pemFile === undefined) return token ? { token } : {};
  if (token) throw new Error("give SWITCH_GITHUB_TOKEN or the SWITCH_GITHUB_APP_* variables, not both");
  if (appId === undefined) throw new Error("SWITCH_GITHUB_APP_ID is required with a private key");
  if ((pem === undefined) === (pemFile === undefined)) {
    throw new Error("give exactly one of SWITCH_GITHUB_APP_PRIVATE_KEY or SWITCH_GITHUB_APP_PRIVATE_KEY_FILE");
  }
  let privateKey = pem;
  if (privateKey === undefined) {
    try {
      privateKey = readFileSync(pemFile as string, "utf8");
    } catch {
      throw new Error("cannot read SWITCH_GITHUB_APP_PRIVATE_KEY_FILE");
    }
  }
  const installationId = env["SWITCH_GITHUB_APP_INSTALLATION_ID"] || undefined;
  return { app: { appId, privateKey, ...(installationId === undefined ? {} : { installationId }) } };
}
