import { APP_PERMISSIONS } from "../src/compiler/github-app.js";

/** An in-memory GitHub (REST and OAuth) for the panel tests, served through an injectable fetch. */

/**
 * Repository endpoints the panel may call, with the fine-grained permissions GitHub accepts for each
 * (any of them, `<permission>:<level>`). Copied from github/docs, src/github-apps/data/fpt-2022-11-28/
 * fine-grained-pat-permissions.json (verb, requestPath, access). Anything not listed answers 403 like GitHub.
 */
export const ENDPOINT_PERMISSIONS: readonly { method: string; pattern: RegExp; any: readonly string[] }[] = [
  { method: "GET", pattern: /^$/, any: ["metadata:read"] },
  { method: "GET", pattern: /^\/git\/ref\/.+$/, any: ["contents:read"] },
  { method: "GET", pattern: /^\/contents\/.+$/, any: ["contents:read"] },
  { method: "PUT", pattern: /^\/contents\/.+$/, any: ["contents:write"] },
  { method: "POST", pattern: /^\/git\/refs$/, any: ["contents:write"] },
  { method: "POST", pattern: /^\/pulls$/, any: ["pull_requests:write"] },
  { method: "GET", pattern: /^\/pulls$/, any: ["pull_requests:read"] },
  { method: "POST", pattern: /^\/labels$/, any: ["issues:write", "pull_requests:write"] },
  { method: "POST", pattern: /^\/issues\/\d+\/labels$/, any: ["issues:write", "pull_requests:write"] },
  { method: "GET", pattern: /^\/pulls\/\d+$/, any: ["pull_requests:read"] },
  { method: "GET", pattern: /^\/pulls\/\d+\/files$/, any: ["pull_requests:read"] },
  { method: "PUT", pattern: /^\/pulls\/\d+\/merge$/, any: ["pull_requests:write"] },
  { method: "PATCH", pattern: /^\/pulls\/\d+$/, any: ["pull_requests:write"] },
  { method: "GET", pattern: /^\/compare\/.+$/, any: ["contents:read"] },
  { method: "GET", pattern: /^\/git\/commits\/[0-9a-f]+$/, any: ["contents:read"] },
  { method: "POST", pattern: /^\/git\/(blobs|trees|commits)$/, any: ["contents:write"] },
  { method: "PATCH", pattern: /^\/git\/refs\/heads\/.+$/, any: ["contents:write"] },
  { method: "DELETE", pattern: /^\/git\/refs\/heads\/.+$/, any: ["contents:write"] },
  { method: "GET", pattern: /^\/issues$/, any: ["issues:read"] },
  { method: "GET", pattern: /^\/actions\/workflows\/[^/]+\/runs$/, any: ["actions:read"] },
];

/** Whether an App holding `granted` may call the endpoint (write includes read). */
export function appMayCall(method: string, rest: string, granted: Readonly<Record<string, string>>): boolean {
  const entry = ENDPOINT_PERMISSIONS.find((e) => e.method === method && e.pattern.test(rest));
  if (!entry) return false;
  return entry.any.some((need) => {
    const [name = "", level = ""] = need.split(":");
    const have = granted[name];
    return have === "write" || have === level;
  });
}
export interface MockPull {
  number: number;
  title: string;
  head: string;
  base: string;
  labels: string[];
  author: string;
  /** Default "open". */
  state?: "open" | "closed";
  merged?: boolean;
  /** Repository the head branch lives in; default the instance repository. */
  headRepo?: string;
  /** Forces GitHub's answer for `mergeable` (null while it "computes"); default: computed from the files. */
  mergeable?: boolean | null | "compute";
  /** Number of GETs that still answer `mergeable: null` before the real value. */
  pendingChecks?: number;
}
export interface MockCall {
  method: string;
  path: string;
  auth: string | null;
  body: unknown;
}
const enc = new TextEncoder();
export async function blobSha(text: string): Promise<string> {
  const body = enc.encode(text);
  const head = enc.encode(`blob ${body.length}\0`);
  const all = new Uint8Array(head.length + body.length);
  all.set(head);
  all.set(body, head.length);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-1", all))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function b64(text: string): string {
  let s = "";
  for (const b of enc.encode(text)) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(content: string): string {
  const s = atob(content);
  return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
}
export class GithubMock {
  login = "ana";
  push = true;
  /** The permissions of the registered GitHub App; the same table `switch github-app` registers. */
  appPermissions: Record<string, string> = { ...APP_PERMISSIONS };
  /** Branch name to files (path to text). `main` always exists. */
  branches: Record<string, Record<string, string>> = { main: {} };
  heads: Record<string, string> = { main: "a".repeat(40) };
  pulls: MockPull[] = [];
  labels = new Set<string>();
  runs: { id: number; status: string; conclusion: string | null; html_url: string; created_at: string; head_sha: string }[] = [];
  calls: MockCall[] = [];
  /** Files of every commit the mock knows (main, branch heads, git-data commits), by commit sha. */
  snapshots: Record<string, Record<string, string>> = {};
  /** Main commit each branch was created from. */
  forks: Record<string, string> = {};
  /** Merge methods the repository refuses (405, like GitHub). */
  disallowedMethods = new Set<string>();
  /** Makes the next merge fail with this status and message. */
  rejectMerge: { status: number; message: string } | undefined;
  /** Makes deleting a branch fail. */
  rejectBranchDelete = false;
  private blobs: Record<string, string> = {};
  private trees: Record<string, Record<string, string>> = {};
  private objects = 0;
  private parents: Record<string, string> = {};
  /** Set to make the next PUT contents on main fail with this status and message. */
  rejectMainPut: { status: number; message: string } | undefined;
  /** Code accepted by the token endpoint, and the PKCE challenge recorded from the authorize redirect. */
  validCode = "code-1";
  challenge: string | undefined;
  tokenCounter = 0;
  /** Refresh tokens that still work. */
  refreshTokens = new Set<string>();
  accessExpiresIn = 28800;
  revoked: string[] = [];
  private commits = 0;
  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    this.calls.push({ method, path: url.pathname + url.search, auth: headers.get("Authorization"), body });
    return this.route(method, url, headers, body);
  };
  /** Remembers the files of main's current commit, so later reads and forks can find them by sha. */
  private ensureSnapshot(): void {
    const sha = this.heads["main"] as string;
    // Tests edit main's files in place, so the snapshot of its current commit is always refreshed.
    this.snapshots[sha] = { ...(this.branches["main"] as Record<string, string>) };
  }
  private nextSha(): string {
    this.commits++;
    return this.commits.toString(16).padStart(40, "c");
  }
  private mergeableOf(p: MockPull): boolean {
    const fork = this.snapshots[this.forks[p.head] ?? ""] ?? (this.branches["main"] as Record<string, string>);
    const main = this.branches["main"] as Record<string, string>;
    const branch = this.branches[p.head] ?? {};
    for (const path of new Set([...Object.keys(fork), ...Object.keys(main), ...Object.keys(branch)])) {
      if (branch[path] !== fork[path] && main[path] !== fork[path] && main[path] !== branch[path]) return false;
    }
    return true;
  }
  private pullJson(p: MockPull): unknown {
    let mergeable: boolean | null;
    if (p.pendingChecks && p.pendingChecks > 0) {
      p.pendingChecks--;
      mergeable = null;
    } else {
      mergeable = p.mergeable === undefined || p.mergeable === "compute" ? this.mergeableOf(p) : p.mergeable;
    }
    return {
      number: p.number,
      title: p.title,
      html_url: `https://github.com/plu-nz/ops.switch/pull/${p.number}`,
      state: p.state ?? "open",
      merged: p.merged === true,
      mergeable,
      labels: p.labels.map((name) => ({ name })),
      base: { ref: p.base },
      head: { ref: p.head, sha: this.heads[p.head] ?? "0".repeat(40), repo: { full_name: p.headRepo ?? "plu-nz/ops.switch" } },
      user: { login: p.author },
      created_at: "2026-01-01T00:00:00Z",
    };
  }
  private json(status: number, value: unknown): Response {
    return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  }
  private async route(method: string, url: URL, headers: Headers, body?: Record<string, unknown>): Promise<Response> {
    const path = url.pathname;
    if (url.origin === "https://github.com") {
      const b = body ?? {};
      if (b["grant_type"] === "refresh_token") {
        if (typeof b["refresh_token"] !== "string" || !this.refreshTokens.delete(b["refresh_token"])) {
          return this.json(200, { error: "bad_refresh_token" });
        }
      } else {
        if (b["code"] !== this.validCode) return this.json(200, { error: "bad_verification_code" });
        const verifier = String(b["code_verifier"]);
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(verifier)));
        const challenge = btoa(String.fromCharCode(...digest)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        if (challenge !== this.challenge) return this.json(200, { error: "bad_verification_code" });
      }
      const n = ++this.tokenCounter;
      this.refreshTokens.add(`ghr_${n}`);
      return this.json(200, {
        access_token: `ghu_${n}`,
        expires_in: this.accessExpiresIn,
        refresh_token: `ghr_${n}`,
        refresh_token_expires_in: 15811200,
        token_type: "bearer",
      });
    }
    if (method === "DELETE" && path.startsWith("/applications/")) {
      this.revoked.push(String((body as { access_token?: string }).access_token));
      return new Response(null, { status: 204 });
    }
    if (!/^Bearer ghu_\d+$/.test(headers.get("Authorization") ?? "")) return this.json(401, { message: "Bad credentials" });
    if (path === "/user") return this.json(200, { login: this.login, avatar_url: `https://avatars.githubusercontent.com/u/1` });
    const m = /^\/repos\/([^/]+\/[^/]+)(\/.*)?$/.exec(path);
    if (!m || m[1] !== "plu-nz/ops.switch") return this.json(404, { message: "Not Found" });
    const rest = m[2] ?? "";
    if (!appMayCall(method, rest, this.appPermissions)) {
      return this.json(403, { message: "Resource not accessible by integration" });
    }
    if (rest === "") return this.json(200, { permissions: { push: this.push, pull: true } });
    let r: RegExpExecArray | null;
    if ((r = /^\/git\/ref\/heads\/(.+)$/.exec(rest))) {
      const sha = this.heads[decodeURIComponent(r[1] as string)];
      return sha ? this.json(200, { object: { sha } }) : this.json(404, { message: "Not Found" });
    }
    if (method === "POST" && rest === "/git/refs") {
      const ref = String(body?.["ref"]).replace("refs/heads/", "");
      if (this.heads[ref]) return this.json(422, { message: "Reference already exists" });
      this.ensureSnapshot();
      this.heads[ref] = String(body?.["sha"]);
      this.branches[ref] = { ...(this.branches["main"] as Record<string, string>) };
      this.forks[ref] = String(body?.["sha"]);
      return this.json(201, { ref: body?.["ref"] });
    }
    if ((r = /^\/contents\/(.+)$/.exec(rest))) {
      const file = decodeURIComponent(r[1] as string);
      if (method === "GET") {
        const ref = url.searchParams.get("ref") ?? "main";
        if (ref === this.heads["main"]) this.ensureSnapshot();
        const files = (ref in this.heads ? this.branches[ref] : (this.snapshots[ref] ?? this.branches["main"])) as Record<string, string>;
        const dir = file.replace(/\/$/, "");
        const entries = Object.keys(files).filter((p) => p.startsWith(dir + "/"));
        if (!(file in files) && entries.length === 0) return this.json(404, { message: "Not Found" });
        if (!(file in files)) {
          return this.json(
            200,
            await Promise.all(entries.map(async (p) => ({ name: p.slice(dir.length + 1), path: p, type: "file", sha: await blobSha(files[p] as string) }))),
          );
        }
        const text = files[file] as string;
        return this.json(200, { sha: await blobSha(text), content: b64(text).replace(/(.{60})/g, "$1\n"), encoding: "base64", type: "file" });
      }
      if (method === "PUT") {
        const branch = String(body?.["branch"]);
        const files = this.branches[branch];
        if (!files) return this.json(404, { message: "Branch not found" });
        if (branch === "main" && this.rejectMainPut) {
          const { status, message } = this.rejectMainPut;
          this.rejectMainPut = undefined;
          return this.json(status, { message });
        }
        const current = file in files ? await blobSha(files[file] as string) : undefined;
        if (current !== undefined && body?.["sha"] !== current) {
          return this.json(409, { message: `${file} does not match ${current}` });
        }
        if (current === undefined && body?.["sha"] !== undefined) return this.json(422, { message: "sha was not supplied correctly" });
        if (current !== undefined && body?.["sha"] === undefined) return this.json(422, { message: "\"sha\" wasn't supplied." });
        const text = unb64(String(body?.["content"]));
        if (branch === "main") this.ensureSnapshot();
        files[file] = text;
        const sha = this.nextSha();
        this.heads[branch] = sha;
        this.snapshots[sha] = { ...files };
        return this.json(branch === "main" && current === undefined ? 201 : 200, {
          content: { sha: await blobSha(text) },
          commit: { sha, html_url: `https://github.com/plu-nz/ops.switch/commit/${sha}` },
        });
      }
    }
    if (method === "POST" && rest === "/pulls") {
      const number = this.pulls.length + 1;
      this.pulls.push({
        number,
        title: String(body?.["title"]),
        head: String(body?.["head"]),
        base: String(body?.["base"]),
        labels: [],
        author: this.login,
      });
      return this.json(201, { number, html_url: `https://github.com/plu-nz/ops.switch/pull/${number}` });
    }
    if (method === "POST" && rest === "/labels") {
      const name = String(body?.["name"]);
      if (this.labels.has(name)) return this.json(422, { message: "Validation Failed" });
      this.labels.add(name);
      return this.json(201, { name });
    }
    if ((r = /^\/issues\/(\d+)\/labels$/.exec(rest)) && method === "POST") {
      const pull = this.pulls.find((p) => p.number === Number(r?.[1]));
      if (!pull) return this.json(404, { message: "Not Found" });
      pull.labels.push(...(body?.["labels"] as string[]));
      return this.json(200, []);
    }
    if (method === "GET" && rest === "/pulls") {
      return this.json(
        200,
        this.pulls
          .filter((p) => (p.state ?? "open") === "open")
          .map((p) => ({
            number: p.number,
            title: p.title,
            html_url: `https://github.com/plu-nz/ops.switch/pull/${p.number}`,
            created_at: "2026-01-01T00:00:00Z",
            user: { login: p.author },
            labels: p.labels.map((name) => ({ name })),
            head: { sha: this.heads[p.head] ?? "0".repeat(40) },
          })),
      );
    }
    if ((r = /^\/pulls\/(\d+)(\/files|\/merge)?$/.exec(rest))) {
      const p = this.pulls.find((x) => x.number === Number(r?.[1]));
      if (!p) return this.json(404, { message: "Not Found" });
      if (method === "GET" && !r[2]) return this.json(200, this.pullJson(p));
      if (method === "GET" && r[2] === "/files") {
        const fork = this.snapshots[this.forks[p.head] ?? ""] ?? {};
        const branch = this.branches[p.head] ?? {};
        const changed = Object.keys(branch).filter((f) => branch[f] !== fork[f]).map((f) => ({ filename: f, status: f in fork ? "modified" : "added" }));
        const removed = Object.keys(fork).filter((f) => !(f in branch)).map((f) => ({ filename: f, status: "removed" }));
        return this.json(200, [...changed, ...removed]);
      }
      if (method === "PATCH" && !r[2]) {
        p.state = body?.["state"] === "closed" ? "closed" : "open";
        return this.json(200, this.pullJson(p));
      }
      if (method === "PUT" && r[2] === "/merge") {
        if (this.rejectMerge) {
          const { status, message } = this.rejectMerge;
          this.rejectMerge = undefined;
          return this.json(status, { message });
        }
        const mergeMethod = String(body?.["merge_method"]);
        if (this.disallowedMethods.has(mergeMethod)) {
          return this.json(405, { message: `${mergeMethod === "merge" ? "Merge commits" : mergeMethod === "squash" ? "Squash merges" : "Rebase merges"} are not allowed on this repository.` });
        }
        if ((p.state ?? "open") !== "open") return this.json(405, { message: "Pull Request is not mergeable" });
        if (body?.["sha"] !== this.heads[p.head]) {
          return this.json(409, { message: "Head branch was modified. Review and try the merge again." });
        }
        if (!this.mergeableOf(p) || p.mergeable === false) return this.json(405, { message: "Pull Request is not mergeable" });
        this.ensureSnapshot();
        const main = this.branches["main"] as Record<string, string>;
        const fork = this.snapshots[this.forks[p.head] ?? ""] ?? {};
        const branch = this.branches[p.head] ?? {};
        for (const f of Object.keys(branch)) if (branch[f] !== fork[f]) main[f] = branch[f] as string;
        const sha = this.nextSha();
        this.heads["main"] = sha;
        this.snapshots[sha] = { ...main };
        p.state = "closed";
        p.merged = true;
        return this.json(200, { sha, merged: true, message: "Pull Request successfully merged" });
      }
    }
    if (method === "GET" && (r = /^\/compare\/(.+)\.\.\.(.+)$/.exec(rest))) {
      const head = decodeURIComponent(r[2] as string);
      const branch = Object.keys(this.heads).find((b) => b !== "main" && this.heads[b] === head);
      return this.json(200, { merge_base_commit: { sha: (branch ? this.forks[branch] : undefined) ?? (this.heads["main"] as string) } });
    }
    if (method === "GET" && (r = /^\/git\/commits\/([0-9a-f]+)$/.exec(rest))) {
      const sha = r[1] as string;
      if (sha === this.heads["main"]) this.ensureSnapshot();
      const files = this.snapshots[sha];
      if (!files) return this.json(404, { message: "Not Found" });
      const tree = `dddd${sha.slice(4)}`;
      this.trees[tree] = { ...files };
      return this.json(200, { sha, tree: { sha: tree } });
    }
    if (method === "POST" && rest === "/git/blobs") {
      // Like Git, the id is the hash of the content, so a blob id equals the sha the contents API reports.
      const text = String(body?.["content"]);
      const id = await blobSha(text);
      this.blobs[id] = text;
      return this.json(201, { sha: id });
    }
    if (method === "POST" && rest === "/git/trees") {
      const base = this.trees[String(body?.["base_tree"])];
      if (!base) return this.json(422, { message: "base tree not found" });
      const files = { ...base };
      const entries = body?.["tree"] as { path: string; sha: string }[];
      for (const e of entries) {
        if (e.path.startsWith(".github/workflows/") && this.appPermissions["workflows"] !== "write") {
          // GitHub refuses a workflow file from an App without the `workflows` permission.
          return this.json(422, {
            message: `refusing to allow a GitHub App to create or update workflow \`${e.path}\` without \`workflows\` permission`,
          });
        }
        files[e.path] = this.blobs[e.sha] as string;
      }
      const id = `eeee${(++this.objects).toString(16).padStart(36, "0")}`;
      this.trees[id] = files;
      return this.json(201, { sha: id, tree: entries.map((e) => ({ path: e.path, sha: e.sha })) });
    }
    if (method === "POST" && rest === "/git/commits") {
      const files = this.trees[String(body?.["tree"])];
      if (!files) return this.json(422, { message: "tree not found" });
      const sha = this.nextSha();
      this.snapshots[sha] = { ...files };
      this.parents[sha] = (body?.["parents"] as string[])[0] as string;
      return this.json(201, { sha, html_url: `https://github.com/plu-nz/ops.switch/commit/${sha}` });
    }
    if ((r = /^\/git\/refs\/heads\/(.+)$/.exec(rest)) && (method === "PATCH" || method === "DELETE")) {
      const branch = decodeURIComponent(r[1] as string);
      if (!(branch in this.heads)) return this.json(422, { message: "Reference does not exist" });
      if (method === "DELETE") {
        if (this.rejectBranchDelete || branch === "main") return this.json(422, { message: "Reference cannot be deleted" });
        delete this.heads[branch];
        delete this.branches[branch];
        return new Response(null, { status: 204 });
      }
      const sha = String(body?.["sha"]);
      const files = this.snapshots[sha];
      if (!files) return this.json(422, { message: "Object does not exist" });
      if (branch === "main" && this.rejectMainPut) {
        const { status, message } = this.rejectMainPut;
        this.rejectMainPut = undefined;
        return this.json(status, { message });
      }
      if (body?.["force"] !== true && this.parents[sha] !== this.heads[branch]) {
        return this.json(422, { message: "Update is not a fast forward" });
      }
      if (branch === "main") this.ensureSnapshot();
      this.heads[branch] = sha;
      this.branches[branch] = { ...files };
      this.forks[branch] = this.parents[sha] ?? (this.heads["main"] as string);
      return this.json(200, { ref: `refs/heads/${branch}` });
    }
    if ((r = /^\/actions\/workflows\/([^/]+)\/runs$/.exec(rest))) {
      const sha = url.searchParams.get("head_sha");
      return this.json(200, { workflow_runs: this.runs.filter((x) => x.head_sha === sha) });
    }
    return this.json(404, { message: "Not Found" });
  }
}
