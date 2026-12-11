/** WebCrypto helpers of the panel: base64url, AES-GCM sealing of cookie payloads, PKCE. Runtime-neutral. */
const encoder = new TextEncoder();
const decoder = new TextDecoder();
export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** Decodes base64url; returns undefined for anything that is not valid base64url. */
export function fromBase64Url(text: string): Uint8Array | undefined {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return undefined;
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return undefined;
  }
}
export function randomToken(bytes: number): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}
/** PKCE S256 code challenge for a verifier. */
export async function pkceChallenge(verifier: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(verifier))));
}
/** Imports `SWITCH_SESSION_KEY` (32 bytes, base64url); undefined when absent or malformed. */
export async function importSessionKey(secret: string | undefined): Promise<CryptoKey | undefined> {
  const raw = secret === undefined ? undefined : fromBase64Url(secret.trim());
  if (raw?.length !== 32) return undefined;
  return crypto.subtle.importKey("raw", raw as BufferSource, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
/** Encrypts a JSON value into base64url(iv ‖ ciphertext); `purpose` (the cookie name) is authenticated. */
export async function seal(key: CryptoKey, purpose: string, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = encoder.encode(JSON.stringify(value));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(purpose) }, key, data),
  );
  const out = new Uint8Array(iv.length + encrypted.length);
  out.set(iv);
  out.set(encrypted, iv.length);
  return toBase64Url(out);
}
/** Decrypts a sealed value; undefined when it is malformed, forged, or sealed for another purpose. */
export async function open(key: CryptoKey, purpose: string, sealed: string): Promise<unknown> {
  const bytes = fromBase64Url(sealed);
  if (!bytes || bytes.length < 12 + 16) return undefined;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: encoder.encode(purpose) },
      key,
      bytes.slice(12),
    );
    return JSON.parse(decoder.decode(plain)) as unknown;
  } catch {
    return undefined;
  }
}
