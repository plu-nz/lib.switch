/** Runtime-neutral parsing and validation of flags files. The schema validator is injected. */
import type { ErrorObject } from "ajv";
import { type Segments } from "./segments.js";
export interface FlagsFile {
    project: string;
    environments: string[];
    /** Named segments of rollout keys (0.8). Absent when the file has none. */
    segments?: Segments;
    /**
     * Flag name to its body: `description`, optional `lifetime` and `expires`, for multivariate flags
     * `type`, `variants` and `off`, and one state per environment. `allow`, `deny` and `targets` still
     * hold segment references; see `expandState`.
     */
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
/** One problem per reserved name used as an environment name (`path` is the JSON pointer of the list or map). */
export declare function reservedEnvironmentProblems(names: unknown, path: string): string[];
/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it with `validate`,
 * and runs the cross-checks that a schema cannot express: every flag defines exactly the listed
 * environments, dates exist, and segment references resolve. Filename and uniqueness checks live in
 * `checkFileWith` and `compile.ts`.
 */
export declare function parseFlagsTextWith(validate: SchemaValidator, text: string): ParseResult;
/** Keys of a flag body that are not environments. */
export declare const FLAG_FIELDS: readonly string[];
export type CheckFile = (file: SourceFile) => {
    data?: FlagsFile;
    problems: string[];
};
/** Validates one file and checks its name against the project. Returns problems prefixed with the file name. */
export declare function checkFileWith(parse: (text: string) => ParseResult, file: SourceFile): {
    data?: FlagsFile;
    problems: string[];
};
