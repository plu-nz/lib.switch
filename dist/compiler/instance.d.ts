import { type InstanceData, type SwitchConfig } from "../contract.js";
/** Instance data for the panel, taken from the validated config. Contains no secrets. */
export declare function buildInstance(config: SwitchConfig): InstanceData;
export declare function serializeInstance(instance: InstanceData): string;
