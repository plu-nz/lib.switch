import type { SwitchConfig } from "../contract.js";
export interface ConfigResult {
    data?: SwitchConfig;
    problems: string[];
}
/**
 * Parses and validates the text of `switch.config.yaml` (duplicate keys, anchors and aliases are
 * errors). `switch compile` never reads it; `switch check` validates it when present.
 */
export declare function parseConfigText(text: string): ConfigResult;
