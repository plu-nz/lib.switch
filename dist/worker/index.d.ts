import { type Snapshot, type SwitchWorker } from "../contract.js";
export type { Snapshot, SwitchEnv, SwitchWorker } from "../contract.js";
/**
 * Builds the Switch Worker for a compiled snapshot. Tokens are verified against
 * the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values) of the Worker env.
 * The Worker never logs and never reads anything but the three request headers.
 */
export declare function createSwitchWorker(snapshot: Snapshot): SwitchWorker;
