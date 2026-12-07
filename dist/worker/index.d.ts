import { type Snapshot, type SwitchWorker } from "../contract.js";
export type { Snapshot, SwitchEnv, SwitchWorker } from "../contract.js";
/** Throws unless `value` is a valid version 1 snapshot; returns it typed. */
export declare function parseSnapshot(value: unknown): Snapshot;
/**
 * Builds the Switch Worker for a compiled snapshot (validated at runtime; throws on invalid input). Tokens are verified against
 * the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values) of the Worker env.
 * The Worker never logs and never reads anything but the three request headers.
 */
export declare function createSwitchWorker(input: unknown): SwitchWorker;
