import { CompileError } from "./compile.js";
import { tokenSecretName } from "../contract.js";
import { generateToken } from "./token.js";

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
  fetch: Fetch;
}

export interface ProvisionResult {
  /** True when the Worker does not exist yet, so no secret was touched. */
  workerMissing: boolean;
  zone?: string;
  created: { secretName: string; project: string; environment: string; token: string }[];
  skipped: string[];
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
    result.created.push({ secretName, project, environment, token: t.token });
  }
  return result;
}
