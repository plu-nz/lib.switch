import type { Snapshot, SwitchWorker } from "../contract.js";

export type { Snapshot, SwitchEnv, SwitchWorker } from "../contract.js";

/** Not implemented yet; see docs/contract.md for the HTTP API it must serve. */
export function createSwitchWorker(_snapshot: Snapshot): SwitchWorker {
  throw new Error("not implemented");
}
