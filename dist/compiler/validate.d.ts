import type { ErrorObject } from "ajv";
export interface FlagsFile {
    project: string;
    environments: string[];
    flags: Record<string, Record<string, unknown>>;
}
export interface ParseResult {
    data?: FlagsFile;
    problems: string[];
}
/** Parses YAML text; duplicate keys, anchors and aliases are errors. */
export declare function parseYamlText(text: string): {
    value?: unknown;
    problems: string[];
};
/** Formats Ajv errors as `<path>: <message>` lines. */
export declare function schemaProblems(errors: readonly ErrorObject[] | null | undefined): string[];
/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it against the JSON
 * Schema, and runs the cross-checks that a schema cannot express: every flag
 * defines exactly the listed environments. Filename and uniqueness checks live
 * in `compile.ts` because they need more than one file.
 */
export declare function parseFlagsText(text: string): ParseResult;
