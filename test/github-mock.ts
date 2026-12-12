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
      this.heads[ref] = String(body?.["sha"]);
      this.branches[ref] = { ...(this.branches["main"] as Record<string, string>) };
      return this.json(201, { ref: body?.["ref"] });
    }
    if ((r = /^\/contents\/(.+)$/.exec(rest))) {
      const file = decodeURIComponent(r[1] as string);
      if (method === "GET") {
        const ref = url.searchParams.get("ref") ?? "main";
        const files = this.branches[ref in this.heads ? ref : "main"] as Record<string, string>;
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
        files[file] = text;
        this.commits++;
        const sha = this.commits.toString(16).padStart(40, "c");
        this.heads[branch] = branch === "main" ? sha : (this.heads[branch] as string);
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
        this.pulls.map((p) => ({
            number: p.number,
            title: p.title,
            html_url: `https://github.com/plu-nz/ops.switch/pull/${p.number}`,
            created_at: "2026-01-01T00:00:00Z",
            user: { login: p.author },
            labels: p.labels.map((name) => ({ name })),
          })),
      );
    }
    if ((r = /^\/actions\/workflows\/([^/]+)\/runs$/.exec(rest))) {
      const sha = url.searchParams.get("head_sha");
      return this.json(200, { workflow_runs: this.runs.filter((x) => x.head_sha === sha) });
    }
    return this.json(404, { message: "Not Found" });
  }
}
