/// <reference types="node" />
/**
 * Reads one file of a GitHub branch through the Contents API with an ETag, so an unchanged file
 * costs a 304. Kept inside the Node runtime on purpose; the TypeScript backend SDK has a similar
 * reader (`src/backend`), and the two can be unified later. Never logs, never puts the token in an error.
 */
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface BranchFileRequest {
  /** `owner/name`. */
  repository: string;
  branch: string;
  path: string;
  /** A token that can read the repository contents (read-only is enough); omit for a public repository. */
  token?: string | undefined;
  /** ETag of the last answer; an unchanged file answers `unchanged`. */
  etag?: string | undefined;
  fetch?: Fetch | undefined;
  /** Default `https://api.github.com`. */
  apiBase?: string | undefined;
}

export type BranchFileResult = { status: "changed"; text: string; etag: string | undefined } | { status: "unchanged" };

const REPOSITORY_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export async function fetchBranchFile(request: BranchFileRequest): Promise<BranchFileResult> {
  if (!REPOSITORY_RE.test(request.repository)) throw new Error(`invalid repository "${request.repository}"`);
  const base = (request.apiBase ?? "https://api.github.com").replace(/\/+$/, "");
  const path = request.path.split("/").map(encodeURIComponent).join("/");
  const url = `${base}/repos/${request.repository}/contents/${path}?ref=${encodeURIComponent(request.branch)}`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.raw+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "plunz-switch",
  };
  if (request.token) headers["Authorization"] = `Bearer ${request.token}`;
  if (request.etag) headers["If-None-Match"] = request.etag;
  const response = await (request.fetch ?? fetch)(url, { headers });
  if (response.status === 304) return { status: "unchanged" };
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error(`GitHub answered ${response.status} for ${request.repository}@${request.branch}:${request.path}`);
  }
  return { status: "changed", text: await response.text(), etag: response.headers.get("ETag") ?? undefined };
}
