import { type ErrorCode } from "../contract.js";
export declare function withCors(headers: Headers, path: string): Headers;
export declare function baseHeaders(cacheControl: string): Headers;
export declare function errorResponse(code: ErrorCode, path: string, extra?: Record<string, string>): Response;
/** Path of a request, or "/" when its URL cannot be parsed. */
export declare function safePath(request: Request): string;
/** Constant-time comparison of two strings; no early exit on the first differing character. */
export declare function timingSafeEqual(a: string, b: string): boolean;
