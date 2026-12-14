/**
 * Rollout evaluation and HTTP caching helpers, built on WebCrypto only so they
 * run unchanged in Workers, browsers, and Node 24.
 */
import type { EnvironmentFlags, FlagState, FlagValue, MultivariateState } from "./contract.js";
import { isMultivariate, sortedJson } from "./rules.js";
import { sha256HexSync } from "./client/sha256.js";

const encoder = new TextEncoder();

function toBytes(data: string | Uint8Array): Uint8Array<ArrayBuffer> {
  return typeof data === "string" ? encoder.encode(data) : new Uint8Array(data);
}

export async function sha256(data: string | Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", toBytes(data)));
}

export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/** Lowercase hex SHA-256 of UTF-8 text or raw bytes. Also the token hash. */
export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  return toHex(await sha256(data));
}

/**
 * Stable bucket 0 to 99: first 4 bytes of SHA-256(UTF-8(flag + ":" + key)) as a
 * big-endian uint32, modulo 100. Project and environment are not hashed.
 */
export async function bucket(flag: string, key: string): Promise<number> {
  const digest = await sha256(`${flag}:${key}`);
  const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  return view.getUint32(0, false) % 100;
}

/**
 * Evaluation, shared by the server and every SDK: a disabled flag is false; a key in `deny` is false;
 * a key in `allow` is true; otherwise true iff rollout is 100, or a key is present and bucket < rollout.
 * Without a key the lists do not apply.
 */
export async function isEnabled(
  flag: string,
  state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">,
  key?: string,
): Promise<boolean> {
  if (!state.enabled) return false;
  if (key !== undefined) {
    if (state.deny?.includes(key)) return false;
    if (state.allow?.includes(key)) return true;
  }
  if (state.rollout === 100) return true;
  if (key === undefined) return false;
  return (await bucket(flag, key)) < state.rollout;
}

/** Same as `bucket`, synchronous, for SDKs that must answer without awaiting (the pure SHA-256 of the client). */
export function bucketSync(flag: string, key: string): number {
  return parseInt(sha256HexSync(`${flag}:${key}`).slice(0, 8), 16) % 100;
}

/** Same rules as `isEnabled`, synchronous. */
export function isEnabledSync(
  flag: string,
  state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">,
  key?: string,
): boolean {
  if (!state.enabled) return false;
  if (key !== undefined) {
    if (state.deny?.includes(key)) return false;
    if (state.allow?.includes(key)) return true;
  }
  if (state.rollout === 100) return true;
  if (key === undefined) return false;
  return bucketSync(flag, key) < state.rollout;
}

type VariantState = Pick<MultivariateState, "variants" | "off" | "enabled" | "serve" | "split" | "targets">;

/**
 * The variant a multivariate state serves, given the bucket of the key (`bucketOf` is only called
 * when the key is present and a split applies). Order: a disabled state serves `off`; a key in
 * `targets[v]` serves `v`; a `split` serves `off` without a key and otherwise the first variant, in
 * ascending code-point order of the names, whose cumulative weight exceeds the bucket; else `serve`.
 */
function chooseVariant(state: VariantState, key: string | undefined, bucketOf: () => number): string {
  if (!state.enabled) return state.off;
  if (key !== undefined && state.targets) {
    for (const name of Object.keys(state.targets).sort()) {
      if (state.targets[name]?.includes(key)) return name;
    }
  }
  if (state.split) {
    if (key === undefined) return state.off;
    const b = bucketOf();
    let cumulative = 0;
    for (const name of Object.keys(state.split).sort()) {
      cumulative += state.split[name] ?? 0;
      if (cumulative > b) return name;
    }
    return state.off;
  }
  return state.serve ?? state.off;
}

/** The name of the variant a multivariate state serves for `key` (see `variantValue`). */
export async function variantName(flag: string, state: VariantState, key?: string): Promise<string> {
  const b = state.enabled && state.split && key !== undefined ? await bucket(flag, key) : 0;
  return chooseVariant(state, key, () => b);
}

/** Same as `variantName`, synchronous. */
export function variantNameSync(flag: string, state: VariantState, key?: string): string {
  return chooseVariant(state, key, () => bucketSync(flag, key as string));
}

/** The value a multivariate state evaluates to for `key`: the value of the variant, never its name. */
export async function variantValue(flag: string, state: MultivariateState, key?: string): Promise<FlagValue> {
  return state.variants[await variantName(flag, state, key)] as FlagValue;
}

/** Same as `variantValue`, synchronous. */
export function variantValueSync(flag: string, state: MultivariateState, key?: string): FlagValue {
  return state.variants[variantNameSync(flag, state, key)] as FlagValue;
}

/** Evaluates every flag of one project and environment. Result keys are sorted. */
export async function evaluate(
  flags: EnvironmentFlags,
  key?: string,
): Promise<Record<string, FlagValue>> {
  const result: Record<string, FlagValue> = {};
  for (const name of Object.keys(flags).sort()) {
    const state = flags[name];
    if (!state) continue;
    result[name] = isMultivariate(state) ? await variantValue(name, state, key) : await isEnabled(name, state, key);
  }
  return result;
}

/** Exact 200 body: sorted flags (and keys inside JSON values), then revision, no whitespace. */
export function serializeBody(
  flags: Record<string, FlagValue>,
  revision: string,
): string {
  const sorted: Record<string, FlagValue> = {};
  for (const name of Object.keys(flags).sort()) {
    const value = flags[name];
    sorted[name] = typeof value === "boolean" || value === undefined ? value === true : sortedJson(value);
  }
  return JSON.stringify({ flags: sorted, revision });
}

/** Weak ETag: W/"<first 32 hex of SHA-256 over the exact body bytes>". */
export async function etagFor(body: string | Uint8Array): Promise<string> {
  return `W/"${(await sha256Hex(body)).slice(0, 32)}"`;
}

/**
 * If-None-Match matching: split on commas, trim, strip a W/ prefix, compare to
 * the ETag without its W/ prefix. "*" matches any ETag.
 */
export function ifNoneMatchMatches(
  header: string | null | undefined,
  etag: string,
): boolean {
  if (!header) return false;
  const strip = (v: string) => (v.startsWith("W/") ? v.slice(2) : v);
  const target = strip(etag);
  for (const raw of header.split(",")) {
    const candidate = raw.trim();
    if (candidate === "") continue;
    if (candidate === "*" || strip(candidate) === target) return true;
  }
  return false;
}
