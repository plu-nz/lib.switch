import { MAX_BACKOFF_MS } from "./backoff.js";
import type { SwitchSource } from "./sources.js";
export { fromGitHub, fromServer, type AppAuth, type GitHubSource, type GitHubSourceOptions, type ServerSource, type ServerSourceOptions, type SwitchSource, } from "./sources.js";
export declare const DEFAULT_POLL_MS = 60000;
export declare const MIN_POLL_MS = 15000;
export { MAX_BACKOFF_MS };
export interface SwitchBackendOptions<D extends Record<string, boolean>> {
    project: string;
    environment: string;
    /** What each flag answers until rules arrive, and for a flag the rules do not mention. */
    defaults: D;
    source: SwitchSource;
    /** Poll interval; default 60 000 ms, minimum 15 000 ms. */
    pollMs?: number;
    /** A rules document to start from (a bundled file, for a cold start without the network). */
    initial?: unknown;
    fetch?: typeof fetch;
}
export interface SwitchBackend<D extends Record<string, boolean>> {
    /** Resolves after the first load attempt, successful or not. Never rejects. */
    ready: Promise<void>;
    /** Synchronous and local. Fail-safe: the last good rules, else `defaults`. */
    isEnabled<K extends keyof D & string>(flag: K, key?: string): boolean;
    /** The commit of the rules in use, or undefined while only defaults answer. */
    revision(): string | undefined;
    /** Calls `fn` after each change of the rules. Returns the unsubscribe function. */
    subscribe(fn: () => void): () => void;
    /** Loads once now, skipping the wait. Never rejects. */
    refresh(): Promise<void>;
    /** Stops polling and cancels the request in flight. Idempotent. */
    close(): void;
}
export declare function createSwitchBackend<D extends Record<string, boolean>>(options: SwitchBackendOptions<D>): SwitchBackend<D>;
