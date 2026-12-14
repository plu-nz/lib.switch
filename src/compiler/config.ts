/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { SwitchConfig } from "../contract.js";
import { parseYamlText, reservedEnvironmentProblems, schemaProblems } from "./validate.js";

export interface ConfigResult {
  data?: SwitchConfig;
  problems: string[];
}

const schema: object = JSON.parse(
  readFileSync(new URL("../../schema/config.schema.json", import.meta.url), "utf8"),
);
const validateSchema = new Ajv2020({ allErrors: true, strict: true }).compile<SwitchConfig>(schema);

/**
 * Parses and validates the text of `switch.config.yaml` (duplicate keys, anchors and aliases are
 * errors). `switch compile` never reads it; `switch check` validates it when present.
 */
export function parseConfigText(text: string): ConfigResult {
  const parsed = parseYamlText(text);
  if (parsed.problems.length > 0) return { problems: parsed.problems };
  const data = parsed.value;
  if (!validateSchema(data)) {
    const reserved = reservedEnvironmentProblems((data as { environments?: unknown } | null)?.environments, "/environments");
    // The schema rejects reserved names too, with a less helpful message; the named one replaces it.
    const rest = (validateSchema.errors ?? []).filter((e) => !(reserved.length > 0 && (e.keyword === "not" || e.keyword === "propertyNames") && e.instancePath.startsWith("/environments")));
    return { problems: [...reserved, ...(rest.length > 0 ? schemaProblems(rest) : [])] };
  }
  return { data, problems: [] };
}

/** Keys accepted by `switch config get`. */
export const CONFIG_KEYS = [
  "repository",
  "address",
  "panel_address",
  "runtime",
  "snapshot_branch",
  "worker_name",
  "account_id_var",
  "environments",
] as const;
export type ConfigKey = (typeof CONFIG_KEYS)[number];

export function isConfigKey(value: string): value is ConfigKey {
  return (CONFIG_KEYS as readonly string[]).includes(value);
}

/** Value of one key as printed by `switch config get`; `environments` is one name per line. Undefined when unset. */
export function configValue(config: SwitchConfig, key: ConfigKey): string | undefined {
  switch (key) {
    case "worker_name":
      return config.cloudflare?.worker_name;
    case "account_id_var":
      return config.cloudflare?.account_id_var;
    case "environments":
      return Object.keys(config.environments).join("\n");
    default:
      return config[key];
  }
}

/**
 * Cross-check between the config and the flags files: every environment used by a flags file must
 * be listed in `environments`, and every listed environment must be used by at least one file.
 */
export function crossCheckConfig(
  config: SwitchConfig,
  flags: readonly { environments: readonly string[] }[],
): string[] {
  const used = new Set(flags.flatMap((f) => f.environments));
  const listed = new Set(Object.keys(config.environments));
  const problems: string[] = [];
  for (const name of [...used].sort()) {
    if (!listed.has(name)) problems.push(`/environments: "${name}" is used in flags but not listed`);
  }
  for (const name of [...listed].sort()) {
    if (!used.has(name)) problems.push(`/environments/${name}: not used by any flags file`);
  }
  return problems;
}
