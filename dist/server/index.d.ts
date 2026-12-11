import { Hono, type Context } from "hono";
import { type Snapshot, type SwitchEnv } from "../contract.js";
export type { Snapshot, SwitchEnv } from "../contract.js";
/** Throws unless `value` is a valid version 1 snapshot; returns it typed. */
export declare function parseSnapshot(value: unknown): Snapshot;
/** Where `createSwitchApp` reads token hashes from. */
export interface SwitchAppOptions {
    /**
     * Returns the token hash (64 hex characters) stored for `SWITCH_TOKEN_<PROJECT>_<ENV>`, or
     * `undefined`. The Hono context of the current request is passed as the second argument for
     * runtimes whose secrets are per request (Cloudflare bindings); other runtimes ignore it.
     */
    secret(name: string, c: Context): string | undefined;
}
/**
 * Builds the runtime-neutral Switch app for a compiled snapshot (validated at runtime; throws on
 * invalid input). Tokens are verified against the hashes returned by `options.secret`.
 * The app never logs and never reads anything but the three request headers. It uses only the
 * Fetch API and WebCrypto.
 */
export declare function createSwitchApp(input: unknown, options: SwitchAppOptions): Hono<{
    Bindings: SwitchEnv;
}>;
