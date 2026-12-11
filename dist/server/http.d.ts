import { type ErrorCode } from "../contract.js";
export declare function withCors(headers: Headers, path: string): Headers;
export declare function baseHeaders(cacheControl: string): Headers;
export declare function errorResponse(code: ErrorCode, path: string, extra?: Record<string, string>): Response;
/** Path of a request, or "/" when its URL cannot be parsed. */
export declare function safePath(request: Request): string;
