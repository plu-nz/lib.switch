export declare function toBase64Url(bytes: Uint8Array): string;
/** Decodes base64url; returns undefined for anything that is not valid base64url. */
export declare function fromBase64Url(text: string): Uint8Array | undefined;
export declare function randomToken(bytes: number): string;
/** PKCE S256 code challenge for a verifier. */
export declare function pkceChallenge(verifier: string): Promise<string>;
/** Imports `SWITCH_SESSION_KEY` (32 bytes, base64url); undefined when absent or malformed. */
export declare function importSessionKey(secret: string | undefined): Promise<CryptoKey | undefined>;
/** Encrypts a JSON value into base64url(iv ‖ ciphertext); `purpose` (the cookie name) is authenticated. */
export declare function seal(key: CryptoKey, purpose: string, value: unknown): Promise<string>;
/** Decrypts a sealed value; undefined when it is malformed, forged, or sealed for another purpose. */
export declare function open(key: CryptoKey, purpose: string, sealed: string): Promise<unknown>;
