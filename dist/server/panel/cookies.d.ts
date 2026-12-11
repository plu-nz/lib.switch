/** Cookie parsing and serialisation for the panel. Only the two panel cookies are ever read. */
export declare function readCookie(header: string | null, name: string): string | undefined;
export interface CookieOptions {
    path: string;
    sameSite: "Strict" | "Lax";
    /** Seconds; 0 deletes the cookie. Omitted means a browser-session cookie. */
    maxAge?: number;
}
export declare function serializeCookie(name: string, value: string, o: CookieOptions): string;
export declare function clearCookie(name: string, o: Omit<CookieOptions, "maxAge">): string;
