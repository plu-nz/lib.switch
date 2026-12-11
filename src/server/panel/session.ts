/** The signed-in session: GitHub tokens sealed into one cookie. Nothing is stored on the server. */
import { OAUTH_COOKIE_MAX_AGE_SECONDS, PANEL_PREFIX, PANEL_AUTH_PREFIX, SESSION_COOKIE, OAUTH_COOKIE } from "../../contract.js";
import { clearCookie, serializeCookie } from "./cookies.js";
import { open, seal } from "./crypto.js";
import { GITHUB_API, GITHUB_WEB, type Fetch } from "./github.js";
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
const REFRESH_MARGIN_MS = 60_000;
const DEFAULT_ACCESS_SECONDS = 8 * 3600;
export const SESSION_COOKIE_OPTIONS = { path: PANEL_PREFIX, sameSite: "Strict" } as const;
export const OAUTH_COOKIE_OPTIONS = { path: PANEL_AUTH_PREFIX, sameSite: "Lax" } as const;
export const clearSessionCookie = (): string => clearCookie(SESSION_COOKIE, SESSION_COOKIE_OPTIONS);
export const clearOAuthCookie = (): string => clearCookie(OAUTH_COOKIE, OAUTH_COOKIE_OPTIONS);
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export async function sealSession(key: CryptoKey, session: Session): Promise<string> {
  const value = await seal(key, SESSION_COOKIE, session);
  return serializeCookie(SESSION_COOKIE, value, SESSION_COOKIE_OPTIONS);
}
export async function openSession(key: CryptoKey, cookie: string): Promise<Session | undefined> {
  const v = await open(key, SESSION_COOKIE, cookie);
  if (
    !isRecord(v) ||
    typeof v["login"] !== "string" ||
    typeof v["avatarUrl"] !== "string" ||
    typeof v["accessToken"] !== "string" ||
    typeof v["accessExpires"] !== "number" ||
    typeof v["refreshToken"] !== "string" ||
    typeof v["refreshExpires"] !== "number"
  ) {
    return undefined;
  }
  return v as unknown as Session;
}
export async function sealOAuth(key: CryptoKey, pending: OAuthPending): Promise<string> {
  const value = await seal(key, OAUTH_COOKIE, pending);
  return serializeCookie(OAUTH_COOKIE, value, { ...OAUTH_COOKIE_OPTIONS, maxAge: OAUTH_COOKIE_MAX_AGE_SECONDS });
}
export async function openOAuth(key: CryptoKey, cookie: string, now: number): Promise<OAuthPending | undefined> {
  const v = await open(key, OAUTH_COOKIE, cookie);
  if (!isRecord(v) || typeof v["state"] !== "string" || typeof v["verifier"] !== "string" || typeof v["expires"] !== "number") {
    return undefined;
  }
  return v["expires"] > now ? (v as unknown as OAuthPending) : undefined;
}
export interface GithubApp {
  clientId: string;
  clientSecret: string;
}
interface Tokens {
  accessToken: string;
  accessExpires: number;
  refreshToken: string;
  refreshExpires: number;
}
async function tokenRequest(fetchImpl: Fetch, web: string, body: Record<string, string>, now: number): Promise<Tokens | undefined> {
  let res: Response;
  try {
    res = await fetchImpl(`${web}/login/oauth/access_token`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "plunz-switch" },
      body: JSON.stringify(body),
    });
  } catch {
    return undefined;
  }
  if (!res.ok) return undefined;
  let v: unknown;
  try {
    v = await res.json();
  } catch {
    return undefined;
  }
  if (!isRecord(v) || typeof v["access_token"] !== "string" || v["error"] !== undefined) return undefined;
  const seconds = (x: unknown, fallback: number): number => (typeof x === "number" && x > 0 ? x : fallback);
  return {
    accessToken: v["access_token"],
    accessExpires: now + seconds(v["expires_in"], DEFAULT_ACCESS_SECONDS) * 1000,
    refreshToken: typeof v["refresh_token"] === "string" ? v["refresh_token"] : "",
    refreshExpires: typeof v["refresh_token"] === "string" ? now + seconds(v["refresh_token_expires_in"], 180 * 86400) * 1000 : 0,
  };
}
/** Exchanges the OAuth code (with the PKCE verifier) for tokens and reads the user. */
export async function exchangeCode(
  fetchImpl: Fetch,
  app: GithubApp,
  args: { code: string; verifier: string; redirectUri: string },
  now: number,
  endpoints: { web?: string; api?: string } = {},
): Promise<Session | undefined> {
  const web = endpoints.web ?? GITHUB_WEB;
  const api = endpoints.api ?? GITHUB_API;
  const tokens = await tokenRequest(
    fetchImpl,
    web,
    {
      client_id: app.clientId,
      client_secret: app.clientSecret,
      code: args.code,
      redirect_uri: args.redirectUri,
      code_verifier: args.verifier,
    },
    now,
  );
  if (!tokens) return undefined;
  let res: Response;
  try {
    res = await fetchImpl(`${api}/user`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokens.accessToken}`,
        "User-Agent": "plunz-switch",
      },
    });
  } catch {
    return undefined;
  }
  if (!res.ok) return undefined;
  const user: unknown = await res.json().catch(() => undefined);
  if (!isRecord(user) || typeof user["login"] !== "string" || !/^[A-Za-z0-9-]{1,39}$/.test(user["login"])) return undefined;
  return { ...tokens, login: user["login"], avatarUrl: typeof user["avatar_url"] === "string" ? user["avatar_url"] : "" };
}
/**
 * Returns the session with a usable access token: the same session when the token is fresh, a
 * refreshed one (`changed`) when it expired, or undefined when the user must sign in again.
 */
export async function ensureFresh(
  fetchImpl: Fetch,
  app: GithubApp,
  session: Session,
  now: number,
  web: string = GITHUB_WEB,
): Promise<{ session: Session; changed: boolean } | undefined> {
  if (now < session.accessExpires - REFRESH_MARGIN_MS) return { session, changed: false };
  if (session.refreshToken === "" || now >= session.refreshExpires) return undefined;
  const tokens = await tokenRequest(
    fetchImpl,
    web,
    {
      client_id: app.clientId,
      client_secret: app.clientSecret,
      grant_type: "refresh_token",
      refresh_token: session.refreshToken,
    },
    now,
  );
  return tokens ? { session: { ...session, ...tokens }, changed: true } : undefined;
}
/** Best effort: asks GitHub to revoke the user's token on sign-out. */
export async function revokeToken(fetchImpl: Fetch, app: GithubApp, token: string, api: string = GITHUB_API): Promise<void> {
  try {
    await fetchImpl(`${api}/applications/${encodeURIComponent(app.clientId)}/token`, {
      method: "DELETE",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Basic ${btoa(`${app.clientId}:${app.clientSecret}`)}`,
        "Content-Type": "application/json",
        "User-Agent": "plunz-switch",
      },
      body: JSON.stringify({ access_token: token }),
    });
  } catch {
    // Signing out succeeds locally either way.
  }
}
