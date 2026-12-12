/**
 * GitHub App authentication with WebCrypto only (Workers, Node, Bun, Deno): an RS256 JWT, then an
 * installation token that is cached until shortly before it expires. Runtime-neutral: no Node APIs.
 */
export interface AppAuth {
  appId: string | number;
  /** PEM, PKCS#1 ("BEGIN RSA PRIVATE KEY", what GitHub issues) or PKCS#8 ("BEGIN PRIVATE KEY"). */
  privateKey: string;
  /** Optional: looked up through `GET /repos/{repository}/installation` when absent. */
  installationId?: string | number;
}

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function derLength(length: number): number[] {
  if (length < 0x80) return [length];
  const bytes: number[] = [];
  for (let n = length; n > 0; n = Math.floor(n / 256)) bytes.unshift(n % 256);
  return [0x80 | bytes.length, ...bytes];
}

function der(tag: number, body: Uint8Array): Uint8Array {
  const head = [tag, ...derLength(body.length)];
  const out = new Uint8Array(head.length + body.length);
  out.set(head);
  out.set(body, head.length);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Wraps a PKCS#1 RSAPrivateKey into a PKCS#8 PrivateKeyInfo, which WebCrypto can import. */
export function pkcs1ToPkcs8(pkcs1: Uint8Array): Uint8Array {
  const version = Uint8Array.of(0x02, 0x01, 0x00);
  // AlgorithmIdentifier: rsaEncryption (1.2.840.113549.1.1.1) with NULL parameters.
  const algorithm = der(
    0x30,
    Uint8Array.of(0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00),
  );
  return der(0x30, concat(version, algorithm, der(0x04, pkcs1)));
}

/** The DER bytes of a PEM private key as PKCS#8, whichever form it came in. */
export function pemToPkcs8(pem: string): Uint8Array {
  const match = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(pem);
  if (!match) throw new Error("switch backend: the private key is not PEM");
  const label = match[1];
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob((match[2] ?? "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  } catch {
    throw new Error("switch backend: the private key is not valid base64");
  }
  if (label === "RSA PRIVATE KEY") return pkcs1ToPkcs8(bytes);
  if (label === "PRIVATE KEY") return bytes;
  throw new Error(`switch backend: unsupported private key type "${label}"`);
}

export async function importKey(pem: string): Promise<CryptoKey> {
  const bytes = pemToPkcs8(pem);
  return crypto.subtle.importKey(
    "pkcs8",
    new Uint8Array(bytes),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

/** A GitHub App JWT: issued 60 s in the past (clock drift), valid 9 minutes (the limit is 10). */
export async function signJwt(key: CryptoKey, appId: string | number, nowMs: number): Promise<string> {
  const iat = Math.floor(nowMs / 1000) - 60;
  const header = base64url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const payload = base64url(encoder.encode(JSON.stringify({ iat, exp: iat + 60 + 540, iss: String(appId) })));
  const data = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(data)));
  return `${data}.${base64url(signature)}`;
}

/** Installation tokens expire after one hour; they are refreshed this long before. */
export const REFRESH_MARGIN_MS = 5 * 60 * 1000;

export interface InstallationToken {
  token: string;
  expiresAt: number;
}

export function installationTokenIsFresh(cached: InstallationToken | undefined, nowMs: number): boolean {
  return cached !== undefined && cached.expiresAt - REFRESH_MARGIN_MS > nowMs;
}
