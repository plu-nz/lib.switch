import type { SwitchWorker } from "../../contract.js";
import { parseSnapshot } from "../../server/index.js";
export { parseSnapshot };
export type { Snapshot, SwitchEnv, SwitchWorker } from "../../contract.js";
/**
 * Builds the Switch Worker for a compiled snapshot (validated at runtime; throws on invalid
 * input). Tokens are verified against the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values)
 * of the Worker env. The Worker never logs and never reads anything but the three request headers.
 */
export declare function createSwitchWorker(input: unknown): SwitchWorker;
