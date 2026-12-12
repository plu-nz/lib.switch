/**
 * Minimal GitHub REST client over an injectable `fetch`. It never logs. Every call carries the
 * signed-in user's token, so commits and pull requests are authored by that user.
 */
export const GITHUB_API = "https://api.github.com";
export const GITHUB_WEB = "https://github.com";
export type Fetch = typeof fetch;
export class GithubError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`GitHub ${status}`);
  }
}
/** The panel error a GitHub failure maps to. */
export type GithubFailure = "unauthorized" | "forbidden" | "not_found" | "conflict" | "invalid" | "upstream";
export function failureOf(error: GithubError): GithubFailure {
  switch (error.status) {
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 422:
      return "invalid";
    default:
      return "upstream";
  }
}
/** True when GitHub rejected a commit because of branch protection or repository rules. */
export function isProtectionRejection(error: GithubError): boolean {
  if (![403, 409, 422].includes(error.status)) return false;
  if (/does not match/i.test(error.detail)) return false;
  return /protected branch|repository rule|must be made through a pull request|required status check|required review|signed commits/i.test(
    error.detail,
  );
}
export interface Github {
  /** Calls the API and returns the parsed JSON (undefined for 204); throws `GithubError`. */
  json<T = unknown>(method: string, path: string, body?: unknown): Promise<T>;
}
export function createGithub(fetchImpl: Fetch, token: string, api: string = GITHUB_API): Github {
  return {
    async json<T>(method: string, path: string, body?: unknown): Promise<T> {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "plunz-switch",
      };
      const init: RequestInit = { method, headers };
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      let res: Response;
      try {
        res = await fetchImpl(api + path, init);
      } catch {
        throw new GithubError(502, "network");
      }
      if (res.status === 204) return undefined as T;
      const text = await res.text();
      let parsed: unknown;
      try {
        parsed = text === "" ? undefined : JSON.parse(text);
      } catch {
        parsed = undefined;
      }
      if (!res.ok) {
        const message =
          typeof parsed === "object" && parsed !== null && "message" in parsed ? String((parsed as { message: unknown }).message) : "";
        throw new GithubError(res.status, message);
      }
      return parsed as T;
    },
  };
}
// ---- Repository operations used by the panel -----------------------------------------------------
export interface RepoFile {
  sha: string;
  text: string;
}
function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}
function decodeBase64Utf8(content: string): string {
  const binary = atob(content.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function encodeBase64Utf8(text: string): string {
  let binary = "";
  for (const b of new TextEncoder().encode(text)) binary += String.fromCharCode(b);
  return btoa(binary);
}
export interface RepoApi {
  repo(): Promise<{ permissions: { push: boolean } }>;
  /** Commit SHA the branch points at. */
  head(branch: string): Promise<string>;
  /** Files of a directory at a ref: name and blob sha. Empty when the directory does not exist. */
  list(dir: string, ref: string): Promise<{ name: string; sha: string }[]>;
  /** Reads a file at a ref; undefined when it does not exist. */
  read(path: string, ref: string): Promise<RepoFile | undefined>;
  /** Creates or updates a file on a branch (the blob `sha` is required to update). */
  put(args: {
    path: string;
    branch: string;
    message: string;
    text: string;
    sha?: string | undefined;
  }): Promise<{ sha: string; commit: { sha: string; url: string } }>;
  createBranch(branch: string, fromSha: string): Promise<void>;
  openPullRequest(args: { title: string; body: string; head: string; base: string }): Promise<{
    number: number;
    url: string;
  }>;
  /** Adds a label to an issue or pull request, creating the label when it is missing. */
  label(number: number, label: string): Promise<void>;
  openPullRequestsWithLabel(label: string): Promise<
    { number: number; title: string; url: string; author: string; createdAt: string }[]
  >;
  deployRuns(workflow: string, sha: string): Promise<
    { id: number; status: string; conclusion: string | null; url: string; createdAt: string }[]
  >;
}
export function repoApi(gh: Github, repository: string): RepoApi {
  const base = `/repos/${repository}`;
  return {
    async repo() {
      const r = await gh.json<{ permissions?: { push?: boolean } }>("GET", base);
      return { permissions: { push: r.permissions?.push === true } };
    },
    async head(branch) {
      const r = await gh.json<{ object: { sha: string } }>("GET", `${base}/git/ref/heads/${encodePath(branch)}`);
      return r.object.sha;
    },
    async list(dir, ref) {
      try {
        const r = await gh.json<{ name: string; sha: string; type: string }[]>(
          "GET",
          `${base}/contents/${encodePath(dir)}?ref=${encodeURIComponent(ref)}`,
        );
        return Array.isArray(r) ? r.filter((e) => e.type === "file").map((e) => ({ name: e.name, sha: e.sha })) : [];
      } catch (error) {
        if (error instanceof GithubError && error.status === 404) return [];
        throw error;
      }
    },
    async read(path, ref) {
      try {
        const r = await gh.json<{ sha: string; content?: string; encoding?: string }>(
          "GET",
          `${base}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`,
        );
        if (r.encoding !== "base64" || typeof r.content !== "string") throw new GithubError(502, "unreadable file");
        return { sha: r.sha, text: decodeBase64Utf8(r.content) };
      } catch (error) {
        if (error instanceof GithubError && error.status === 404) return undefined;
        throw error;
      }
    },
    async put({ path, branch, message, text, sha }) {
      const r = await gh.json<{ content: { sha: string }; commit: { sha: string; html_url: string } }>(
        "PUT",
        `${base}/contents/${encodePath(path)}`,
        { message, content: encodeBase64Utf8(text), branch, ...(sha === undefined ? {} : { sha }) },
      );
      return { sha: r.content.sha, commit: { sha: r.commit.sha, url: r.commit.html_url } };
    },
    async createBranch(branch, fromSha) {
      await gh.json("POST", `${base}/git/refs`, { ref: `refs/heads/${branch}`, sha: fromSha });
    },
    async openPullRequest(args) {
      const r = await gh.json<{ number: number; html_url: string }>("POST", `${base}/pulls`, args);
      return { number: r.number, url: r.html_url };
    },
    async label(number, label) {
      try {
        await gh.json("POST", `${base}/labels`, { name: label, color: "1d76db", description: "Opened by the Switch panel" });
      } catch (error) {
        // 422 already_exists is the normal case; a missing permission is tolerated and surfaces below.
        if (!(error instanceof GithubError)) throw error;
      }
      await gh.json("POST", `${base}/issues/${number}/labels`, { labels: [label] });
    },
    async openPullRequestsWithLabel(label) {
      // The pulls endpoint needs only pull_requests:read; /issues would need issues:read, which the App lacks.
      const r = await gh.json<
        { number: number; title: string; html_url: string; created_at: string; user?: { login: string }; labels?: { name: string }[] }[]
      >("GET", `${base}/pulls?state=open&per_page=100`);
      return r
        .filter((i) => (i.labels ?? []).some((l) => l.name === label))
        .slice(0, 50)
        .map((i) => ({
          number: i.number,
          title: i.title,
          url: i.html_url,
          author: i.user?.login ?? "",
          createdAt: i.created_at,
        }));
    },
    async deployRuns(workflow, sha) {
      const r = await gh.json<{
        workflow_runs: { id: number; status: string; conclusion: string | null; html_url: string; created_at: string }[];
      }>("GET", `${base}/actions/workflows/${encodeURIComponent(workflow)}/runs?head_sha=${encodeURIComponent(sha)}&per_page=5`);
      return r.workflow_runs.map((x) => ({
        id: x.id,
        status: x.status,
        conclusion: x.conclusion,
        url: x.html_url,
        createdAt: x.created_at,
      }));
    },
  };
}
