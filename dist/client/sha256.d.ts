/**
 * Synchronous SHA-256 (lowercase hex). WebCrypto is async, but the cache must
 * be matched to the token before the first `get`, so the fingerprint uses this.
 */
export declare function sha256HexSync(text: string): string;
