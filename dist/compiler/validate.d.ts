import { reservedEnvironmentProblems, parseYamlText, schemaProblems, type FlagsFile, type ParseResult } from "../flags/parse.js";
export { parseYamlText, reservedEnvironmentProblems, schemaProblems };
export type { FlagsFile, ParseResult };
export declare const validateSchema: import("ajv/dist/2020.js").ValidateFunction<FlagsFile>;
/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it against the JSON
 * Schema with runtime Ajv, and runs the cross-checks that a schema cannot express. Filename and
 * uniqueness checks live in `compile.ts` because they need more than one file.
 */
export declare function parseFlagsText(text: string): ParseResult;
