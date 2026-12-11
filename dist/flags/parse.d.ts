/** Runtime-neutral parsing and validation of flags files. The schema validator is injected. */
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
export interface SourceFile {
    /** File name such as "stock.yaml". */
    name: string;
    text: string;
}
/** A compiled JSON Schema validator (runtime Ajv or the generated standalone one). */
export type SchemaValidator = ((data: unknown) => boolean) & {
    errors?: ErrorObject[] | null;
};
/** Parses YAML text; duplicate keys, anchors and aliases are errors. */
export declare function parseYamlText(text: string): {
    value?: unknown;
    problems: string[];
};
/** Formats Ajv errors as `<path>: <message>` lines. */
export declare function schemaProblems(errors: readonly ErrorObject[] | null | undefined): string[];
/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it with `validate`,
 * and runs the cross-checks that a schema cannot express: every flag defines exactly the listed
 * environments. Filename and uniqueness checks live in `checkFileWith` and `compile.ts`.
 */
export declare function parseFlagsTextWith(validate: SchemaValidator, text: string): ParseResult;
export type CheckFile = (file: SourceFile) => {
    data?: FlagsFile;
    problems: string[];
};
/** Validates one file and checks its name against the project. Returns problems prefixed with the file name. */
export declare function checkFileWith(parse: (text: string) => ParseResult, file: SourceFile): {
    data?: FlagsFile;
    problems: string[];
};
