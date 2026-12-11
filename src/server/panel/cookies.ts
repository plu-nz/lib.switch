/** Cookie parsing and serialisation for the panel. Only the two panel cookies are ever read. */
export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}
export interface CookieOptions {
  path: string;
  sameSite: "Strict" | "Lax";
  /** Seconds; 0 deletes the cookie. Omitted means a browser-session cookie. */
  maxAge?: number;
}
export function serializeCookie(name: string, value: string, o: CookieOptions): string {
  const parts = [`${name}=${value}`, `Path=${o.path}`, "Secure", "HttpOnly", `SameSite=${o.sameSite}`];
  if (o.maxAge !== undefined) parts.push(`Max-Age=${o.maxAge}`);
  return parts.join("; ");
}
export function clearCookie(name: string, o: Omit<CookieOptions, "maxAge">): string {
  return serializeCookie(name, "", { ...o, maxAge: 0 });
}
