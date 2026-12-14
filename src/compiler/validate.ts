/// <reference types="node" />
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import {
  parseFlagsTextWith,
  reservedEnvironmentProblems,
  parseYamlText,
  schemaProblems,
  type FlagsFile,
  type ParseResult,
} from "../flags/parse.js";

export { parseYamlText, reservedEnvironmentProblems, schemaProblems };
export type { FlagsFile, ParseResult };

const schema: object = JSON.parse(
  readFileSync(new URL("../../schema/flags.schema.json", import.meta.url), "utf8"),
);
export const validateSchema = new Ajv2020({ allErrors: true, strict: true }).compile<FlagsFile>(schema);

/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it against the JSON
 * Schema with runtime Ajv, and runs the cross-checks that a schema cannot express. Filename and
 * uniqueness checks live in `compile.ts` because they need more than one file.
 */
export function parseFlagsText(text: string): ParseResult {
  return parseFlagsTextWith(validateSchema, text);
}
