import type { FlagValue, SwitchClient, SwitchClientOptions } from "../contract.js";
export type { SwitchCache, SwitchClient, SwitchClientOptions } from "../contract.js";
export declare function createSwitchClient<D extends Record<string, FlagValue>>(options: SwitchClientOptions<D>): SwitchClient<D>;
