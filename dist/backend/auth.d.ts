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
/** Wraps a PKCS#1 RSAPrivateKey into a PKCS#8 PrivateKeyInfo, which WebCrypto can import. */
export declare function pkcs1ToPkcs8(pkcs1: Uint8Array): Uint8Array;
/** The DER bytes of a PEM private key as PKCS#8, whichever form it came in. */
export declare function pemToPkcs8(pem: string): Uint8Array;
export declare function importKey(pem: string): Promise<CryptoKey>;
/** A GitHub App JWT: issued 60 s in the past (clock drift), valid 9 minutes (the limit is 10). */
export declare function signJwt(key: CryptoKey, appId: string | number, nowMs: number): Promise<string>;
/** Installation tokens expire after one hour; they are refreshed this long before. */
export declare const REFRESH_MARGIN_MS: number;
export interface InstallationToken {
    token: string;
    expiresAt: number;
}
export declare function installationTokenIsFresh(cached: InstallationToken | undefined, nowMs: number): boolean;
