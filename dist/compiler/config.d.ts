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
/** Keys accepted by `switch config get`. */
export declare const CONFIG_KEYS: readonly ["repository", "address", "panel_address", "runtime", "snapshot_branch", "worker_name", "account_id_var", "environments"];
export type ConfigKey = (typeof CONFIG_KEYS)[number];
export declare function isConfigKey(value: string): value is ConfigKey;
/** Value of one key as printed by `switch config get`; `environments` is one name per line. Undefined when unset. */
export declare function configValue(config: SwitchConfig, key: ConfigKey): string | undefined;
/**
 * Cross-check between the config and the flags files: every environment used by a flags file must
 * be listed in `environments`, and every listed environment must be used by at least one file.
 */
export declare function crossCheckConfig(config: SwitchConfig, flags: readonly {
    environments: readonly string[];
}[]): string[];
