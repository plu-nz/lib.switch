/**
 * The retry delay after a failed poll, shared by the backend SDK and the Node runtime: exponential
 * from the poll period up to five minutes with jitter, or the wait GitHub asked for (rate limits)
 * when it gave one. Runtime-neutral.
 */
export declare const MAX_BACKOFF_MS: number;
/** `failures` counts consecutive failures including this one. Never shorter than `pollMs`. */
export declare function backoffDelay(failures: number, pollMs: number, retryAfterMs: number | undefined): number;
