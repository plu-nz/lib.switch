/**
 * The retry delay after a failed poll, shared by the backend SDK and the Node runtime: exponential
 * from the poll period up to five minutes with jitter, or the wait GitHub asked for (rate limits)
 * when it gave one. Runtime-neutral.
 */
export const MAX_BACKOFF_MS = 5 * 60_000;

/** `failures` counts consecutive failures including this one. Never shorter than `pollMs`. */
export function backoffDelay(failures: number, pollMs: number, retryAfterMs: number | undefined): number {
  const exponential = Math.min(MAX_BACKOFF_MS, pollMs * 2 ** failures);
  const jitter = 0.8 + Math.random() * 0.4;
  if (retryAfterMs !== undefined) return Math.max(pollMs, retryAfterMs) + Math.random() * 1000;
  return Math.max(pollMs, exponential * jitter);
}
