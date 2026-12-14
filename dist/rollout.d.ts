/**
 * Rollout evaluation and HTTP caching helpers, built on WebCrypto only so they
 * run unchanged in Workers, browsers, and Node 24.
 */
import type { EnvironmentFlags, FlagState, FlagValue, MultivariateState } from "./contract.js";
export declare function sha256(data: string | Uint8Array): Promise<Uint8Array>;
export declare function toHex(bytes: Uint8Array): string;
/** Lowercase hex SHA-256 of UTF-8 text or raw bytes. Also the token hash. */
export declare function sha256Hex(data: string | Uint8Array): Promise<string>;
/**
 * Stable bucket 0 to 99: first 4 bytes of SHA-256(UTF-8(flag + ":" + key)) as a
 * big-endian uint32, modulo 100. Project and environment are not hashed.
 */
export declare function bucket(flag: string, key: string): Promise<number>;
/**
 * Evaluation, shared by the server and every SDK: a disabled flag is false; a key in `deny` is false;
 * a key in `allow` is true; otherwise true iff rollout is 100, or a key is present and bucket < rollout.
 * Without a key the lists do not apply.
 */
export declare function isEnabled(flag: string, state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">, key?: string): Promise<boolean>;
/** Same as `bucket`, synchronous, for SDKs that must answer without awaiting (the pure SHA-256 of the client). */
export declare function bucketSync(flag: string, key: string): number;
/** Same rules as `isEnabled`, synchronous. */
export declare function isEnabledSync(flag: string, state: Pick<FlagState, "enabled" | "rollout" | "allow" | "deny">, key?: string): boolean;
type VariantState = Pick<MultivariateState, "variants" | "off" | "enabled" | "serve" | "split" | "targets">;
/** The name of the variant a multivariate state serves for `key` (see `variantValue`). */
export declare function variantName(flag: string, state: VariantState, key?: string): Promise<string>;
/** Same as `variantName`, synchronous. */
export declare function variantNameSync(flag: string, state: VariantState, key?: string): string;
/** The value a multivariate state evaluates to for `key`: the value of the variant, never its name. */
export declare function variantValue(flag: string, state: MultivariateState, key?: string): Promise<FlagValue>;
/** Same as `variantValue`, synchronous. */
export declare function variantValueSync(flag: string, state: MultivariateState, key?: string): FlagValue;
/** Evaluates every flag of one project and environment. Result keys are sorted. */
export declare function evaluate(flags: EnvironmentFlags, key?: string): Promise<Record<string, FlagValue>>;
/** Exact 200 body: sorted flags (and keys inside JSON values), then revision, no whitespace. */
export declare function serializeBody(flags: Record<string, FlagValue>, revision: string): string;
/** Weak ETag: W/"<first 32 hex of SHA-256 over the exact body bytes>". */
export declare function etagFor(body: string | Uint8Array): Promise<string>;
/**
 * If-None-Match matching: split on commas, trim, strip a W/ prefix, compare to
 * the ETag without its W/ prefix. "*" matches any ETag.
 */
export declare function ifNoneMatchMatches(header: string | null | undefined, etag: string): boolean;
export {};
