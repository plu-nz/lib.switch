import {
  CACHE_CONTROL_ERROR,
  CORS_ALLOW_HEADERS,
  CORS_EXPOSE_HEADERS,
  CONTENT_TYPE_JSON,
  ERROR_STATUS,
  RULES_PATH,
  type ErrorCode,
} from "../contract.js";

/** Response helpers shared by the app and the runtime adapters. Not part of the public API. */
function isApiPath(path: string): boolean {
  // /v1/rules is for backends only: no CORS headers, so a browser never reads it.
  return path === "/v1" || (path.startsWith("/v1/") && path !== RULES_PATH);
}

export function withCors(headers: Headers, path: string): Headers {
  if (isApiPath(path)) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
    headers.set("Access-Control-Expose-Headers", CORS_EXPOSE_HEADERS);
  }
  return headers;
}

export function baseHeaders(cacheControl: string): Headers {
  return new Headers({
    "Content-Type": CONTENT_TYPE_JSON,
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
  });
}

export function errorResponse(code: ErrorCode, path: string, extra?: Record<string, string>): Response {
  const headers = baseHeaders(CACHE_CONTROL_ERROR);
  for (const [k, v] of Object.entries(extra ?? {})) headers.set(k, v);
  return new Response(JSON.stringify({ error: code }), {
    status: ERROR_STATUS[code],
    headers: withCors(headers, path),
  });
}

/** Path of a request, or "/" when its URL cannot be parsed. */
export function safePath(request: Request): string {
  try {
    return new URL(request.url).pathname;
  } catch {
    return "/";
  }
}
/** Constant-time comparison of two strings; no early exit on the first differing character. */
export function timingSafeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
