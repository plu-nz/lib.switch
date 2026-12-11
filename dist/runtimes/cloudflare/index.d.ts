import type { SwitchWorker } from "../../contract.js";
import { parseSnapshot, type PanelOptions } from "../../server/index.js";
export { parseSnapshot };
export type { PanelAsset, PanelAssets, PanelOptions } from "../../server/index.js";
export type { Snapshot, SwitchEnv, SwitchWorker } from "../../contract.js";
/**
 * Builds the Switch Worker for a compiled snapshot (validated at runtime; throws on invalid
 * input). Tokens are verified against the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values)
 * of the Worker env. The Worker never logs and never reads anything but the three request headers.
 * With `panel` (the instance data from `.switch/instance.json`, plus the built single-page app as
 * `assets`) it also serves the panel; the panel secrets are read from the same Worker env.
 */
export declare function createSwitchWorker(input: unknown, panel?: PanelOptions): SwitchWorker;
