import { type Fetch } from "./github.js";
export interface Session {
    login: string;
    avatarUrl: string;
    accessToken: string;
    /** Epoch ms when the access token expires. */
    accessExpires: number;
    refreshToken: string;
    /** Epoch ms when the refresh token expires; 0 when GitHub issued none. */
    refreshExpires: number;
}
export interface OAuthPending {
    state: string;
    verifier: string;
    /** Epoch ms. */
    expires: number;
}
export declare const SESSION_COOKIE_OPTIONS: {
    readonly path: "/panel/";
    readonly sameSite: "Strict";
};
export declare const OAUTH_COOKIE_OPTIONS: {
    readonly path: "/panel/auth/";
    readonly sameSite: "Lax";
};
export declare const clearSessionCookie: () => string;
export declare const clearOAuthCookie: () => string;
export declare function sealSession(key: CryptoKey, session: Session): Promise<string>;
export declare function openSession(key: CryptoKey, cookie: string): Promise<Session | undefined>;
export declare function sealOAuth(key: CryptoKey, pending: OAuthPending): Promise<string>;
export declare function openOAuth(key: CryptoKey, cookie: string, now: number): Promise<OAuthPending | undefined>;
export interface GithubApp {
    clientId: string;
    clientSecret: string;
}
/** Exchanges the OAuth code (with the PKCE verifier) for tokens and reads the user. */
export declare function exchangeCode(fetchImpl: Fetch, app: GithubApp, args: {
    code: string;
    verifier: string;
    redirectUri: string;
}, now: number, endpoints?: {
    web?: string;
    api?: string;
}): Promise<Session | undefined>;
/**
 * Returns the session with a usable access token: the same session when the token is fresh, a
 * refreshed one (`changed`) when it expired, or undefined when the user must sign in again.
 */
export declare function ensureFresh(fetchImpl: Fetch, app: GithubApp, session: Session, now: number, web?: string): Promise<{
    session: Session;
    changed: boolean;
} | undefined>;
/** Best effort: asks GitHub to revoke the user's token on sign-out. */
export declare function revokeToken(fetchImpl: Fetch, app: GithubApp, token: string, api?: string): Promise<void>;
