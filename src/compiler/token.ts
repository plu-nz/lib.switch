import { serverTokenSecretName, tokenSecretName } from "../contract.js";
import { sha256Hex } from "../rollout.js";

export interface GeneratedToken {
  token: string;
  hash: string;
  secretName: string;
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** `swt_` + 32 random bytes in base64url; the hash is the lowercase hex SHA-256 of the whole token. */
export async function generateToken(project: string, environment: string): Promise<GeneratedToken> {
  const token = `swt_${base64url(crypto.getRandomValues(new Uint8Array(32)))}`;
  return { token, hash: await sha256Hex(token), secretName: tokenSecretName(project, environment) };
}

/** `sws_` + 32 random bytes in base64url: a server token for `/v1/rules`; same hashing as a client token. */
export async function generateServerToken(project: string, environment: string): Promise<GeneratedToken> {
  const token = `sws_${base64url(crypto.getRandomValues(new Uint8Array(32)))}`;
  return { token, hash: await sha256Hex(token), secretName: serverTokenSecretName(project, environment) };
}
