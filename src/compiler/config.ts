/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { SwitchConfig } from "../contract.js";
import { parseYamlText, schemaProblems } from "./validate.js";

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
  if (!validateSchema(data)) return { problems: schemaProblems(validateSchema.errors) };
  return { data, problems: [] };
}
