import { CompileError } from "./compile.js";
import { SECRET_GITHUB_CLIENT_ID, SECRET_GITHUB_CLIENT_SECRET, SECRET_SESSION_KEY, serverTokenSecretName, tokenSecretName } from "../contract.js";
import { generateServerToken, generateToken } from "./token.js";

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface ProvisionInput {
  /** Cloudflare API token used for this run only. */
  apiToken: string;
  accountId: string;
  /** Worker script name. */
  workerName: string;
  /** Public address of the instance, `https://host`. */
  address: string;
  /** Every (project, environment) pair that needs a token. */
  pairs: readonly { project: string; environment: string }[];
  /** `project/env` pairs whose token is replaced. */
  rotate: readonly string[];
  /** Pairs that also get a server token (`/v1/rules`); opt-in. Existing secrets are skipped. */
  serverPairs?: readonly { project: string; environment: string }[];
  /** `project/env` pairs whose server token is replaced. */
  rotateServer?: readonly string[];
  /**
   * Also set the panel's three Worker secrets. The GitHub App values are asked for only when a secret
   * has to be written, so a repeated run needs no input. `rotate` replaces all three (and so signs everyone out).
   */
  panel?: {
    rotate: boolean;
    clientId: () => Promise<string>;
    clientSecret: () => Promise<string>;
  };
  fetch: Fetch;
}

export interface ProvisionResult {
  /** True when the Worker does not exist yet, so no secret was touched. */
  workerMissing: boolean;
  zone?: string;
  created: { secretName: string; project: string; environment: string; token: string; kind: "client" | "server" }[];
  skipped: string[];
  /** Panel secrets written and skipped (names only; values are never returned). */
  panel?: { created: string[]; skipped: string[] };
}

const API = "https://api.cloudflare.com/client/v4";

interface Envelope {
  success?: boolean;
  errors?: { code?: number; message?: string }[];
  result?: unknown;
}

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call(input: ProvisionInput, method: string, path: string, body?: unknown): Promise<Envelope> {
  const init: RequestInit = {
    method,
    headers: {
      Authorization: `Bearer ${input.apiToken}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
  const res = await input.fetch(`${API}${path}`, init);
  let envelope: Envelope = {};
  try {
    envelope = (await res.json()) as Envelope;
  } catch {
    // keep the empty envelope; the status decides
  }
  if (!res.ok || envelope.success === false) {
    const detail = (envelope.errors ?? []).map((e) => e.message ?? String(e.code)).join("; ");
    throw new ApiError(`Cloudflare API ${method} ${path}: ${res.status}${detail ? ` ${detail}` : ""}`, res.status);
  }
  return envelope;
}

/** Candidate zone names for a host, longest first: `a.b.example.com` gives `a.b.example.com`, `b.example.com`, `example.com`. */
export function zoneCandidates(host: string): string[] {
  const labels = host.split(".");
  const out: string[] = [];
  for (let i = 0; i <= labels.length - 2; i++) out.push(labels.slice(i).join("."));
  return out;
}

async function findZone(input: ProvisionInput, host: string): Promise<string | undefined> {
  for (const name of zoneCandidates(host)) {
    const query = `name=${encodeURIComponent(name)}&account.id=${encodeURIComponent(input.accountId)}`;
    const { result } = await call(input, "GET", `/zones?${query}`);
    if (Array.isArray(result) && result.length > 0) return name;
  }
  return undefined;
}

/**
 * Creates the Cloudflare side of an instance: checks the zone of the address, then sets one Worker
 * secret (the token hash) per project and environment that has none yet. Existing secrets are
 * skipped unless listed in `rotate`. Raw tokens are returned once and never stored.
 */
export async function provision(input: ProvisionInput): Promise<ProvisionResult> {
  const account = encodeURIComponent(input.accountId);
  const script = encodeURIComponent(input.workerName);
  const host = new URL(input.address).hostname;
  const zone = await findZone(input, host);
  if (zone === undefined) {
    throw new CompileError([`no zone for ${host} in account ${input.accountId}; add the domain to Cloudflare first`]);
  }

  let existing: Set<string>;
  try {
    const { result } = await call(input, "GET", `/accounts/${account}/workers/scripts/${script}/secrets`);
    existing = new Set(
      (Array.isArray(result) ? (result as { name?: string }[]) : []).flatMap((s) => (s.name ? [s.name] : [])),
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { workerMissing: true, zone, created: [], skipped: [] };
    }
    throw error;
  }

  const result: ProvisionResult = { workerMissing: false, zone, created: [], skipped: [] };
  // Panel secrets first: a missing input must fail before anything is written, or the tokens printed after would be lost.
  if (input.panel) {
    const panel = { created: [] as string[], skipped: [] as string[] };
    const wanted = [SECRET_SESSION_KEY, SECRET_GITHUB_CLIENT_ID, SECRET_GITHUB_CLIENT_SECRET];
    const todo = wanted.filter((name) => input.panel?.rotate || !existing.has(name));
    // Ask for every missing input before the first write, so a bad answer leaves nothing half set.
    const values = new Map<string, string>();
    if (todo.includes(SECRET_GITHUB_CLIENT_ID)) values.set(SECRET_GITHUB_CLIENT_ID, (await input.panel.clientId()).trim());
    if (todo.includes(SECRET_GITHUB_CLIENT_SECRET)) {
      values.set(SECRET_GITHUB_CLIENT_SECRET, (await input.panel.clientSecret()).trim());
    }
    if (todo.includes(SECRET_SESSION_KEY)) values.set(SECRET_SESSION_KEY, generateSessionKey());
    for (const name of wanted) {
      const text = values.get(name);
      if (text === undefined) {
        panel.skipped.push(name);
        continue;
      }
      await call(input, "PUT", `/accounts/${account}/workers/scripts/${script}/secrets`, {
        name,
        text,
        type: "secret_text",
      });
      panel.created.push(name);
    }
    result.panel = panel;
  }
  for (const { project, environment } of input.pairs) {
    const secretName = tokenSecretName(project, environment);
    if (existing.has(secretName) && !input.rotate.includes(`${project}/${environment}`)) {
      result.skipped.push(secretName);
      continue;
    }
    const t = await generateToken(project, environment);
    await call(input, "PUT", `/accounts/${account}/workers/scripts/${script}/secrets`, {
      name: secretName,
      text: t.hash,
      type: "secret_text",
    });
    result.created.push({ secretName, project, environment, token: t.token, kind: "client" });
  }
  for (const { project, environment } of input.serverPairs ?? []) {
    const secretName = serverTokenSecretName(project, environment);
    if (existing.has(secretName) && !(input.rotateServer ?? []).includes(`${project}/${environment}`)) {
      result.skipped.push(secretName);
      continue;
    }
    const t = await generateServerToken(project, environment);
    await call(input, "PUT", `/accounts/${account}/workers/scripts/${script}/secrets`, {
      name: secretName,
      text: t.hash,
      type: "secret_text",
    });
    result.created.push({ secretName, project, environment, token: t.token, kind: "server" });
  }
  return result;
}

/** 32 random bytes in base64url: the key that seals the panel's session cookie. */
export function generateSessionKey(): string {
  let binary = "";
  for (const b of crypto.getRandomValues(new Uint8Array(32))) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
