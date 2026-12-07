import type { SwitchClient, SwitchClientOptions } from "../contract.js";

export type { SwitchCache, SwitchClient, SwitchClientOptions } from "../contract.js";

/** Not implemented yet; see docs/contract.md for the behaviour it must have. */
export function createSwitchClient<D extends Record<string, boolean>>(
  _options: SwitchClientOptions<D>,
): SwitchClient<D> {
  throw new Error("not implemented");
}
