export interface GeneratedToken {
    token: string;
    hash: string;
    secretName: string;
}
/** `swt_` + 32 random bytes in base64url; the hash is the lowercase hex SHA-256 of the whole token. */
export declare function generateToken(project: string, environment: string): Promise<GeneratedToken>;
