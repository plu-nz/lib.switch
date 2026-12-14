/** Runtime-neutral parsing and validation of flags files. The schema validator is injected. */
import type { ErrorObject } from "ajv";
import { parseDocument, visit } from "yaml";
import { RESERVED_ENVIRONMENTS } from "../contract.js";
import { isRealDate } from "./lifecycle.js";
import { booleanFlagProblems, flagTypeOf, isMultivariateFlag, multivariateFlagProblems, projectSizeProblems } from "./multivariate.js";
import { expandState, isReference, type Segments } from "./segments.js";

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
export type SchemaValidator = ((data: unknown) => boolean) & { errors?: ErrorObject[] | null };

/** Parses YAML text; duplicate keys, anchors and aliases are errors. */
export function parseYamlText(text: string): { value?: unknown; problems: string[] } {
  const doc = parseDocument(text, { uniqueKeys: true });
  if (doc.errors.length > 0) {
    return {
      problems: doc.errors.map((e) => {
        const message = e.message.replace(/\s+/g, " ");
        // A segment reference such as @beta_testers cannot start a plain scalar.
        const hint = message.includes("reserved character @") ? ' (a segment reference must be quoted: "@name")' : "";
        return `YAML: ${message}${hint}`;
      }),
    };
  }
  let anchored = false;
  visit(doc, {
    Alias: () => void (anchored = true),
    Node: (_key, node) => void (node.anchor && (anchored = true)),
  });
  if (anchored) return { problems: ["YAML: anchors and aliases are not allowed"] };
  return { value: doc.toJS() as unknown, problems: [] };
}

/** Formats Ajv errors as `<path>: <message>` lines. */
export function schemaProblems(errors: readonly ErrorObject[] | null | undefined): string[] {
  const problems = (errors ?? []).map((e) => {
    const extra =
      e.keyword === "additionalProperties" ? ` (${String(e.params["additionalProperty"])})` : "";
    return `${e.instancePath || "/"}: ${e.message ?? "invalid"}${extra}`;
  });
  return problems.length > 0 ? problems : ["/: invalid"];
}

/** One problem per reserved name used as an environment name (`path` is the JSON pointer of the list or map). */
export function reservedEnvironmentProblems(names: unknown, path: string): string[] {
  if (!Array.isArray(names) && (typeof names !== "object" || names === null)) return [];
  const list = Array.isArray(names) ? names : Object.keys(names);
  return list
    .filter((n): n is string => typeof n === "string" && RESERVED_ENVIRONMENTS.includes(n))
    .map((n) => `${path}: environment name "${n}" is reserved (flag-level keys: ${RESERVED_ENVIRONMENTS.join(", ")}); rename the environment`);
}

/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it with `validate`,
 * and runs the cross-checks that a schema cannot express: every flag defines exactly the listed
 * environments, dates exist, and segment references resolve. Filename and uniqueness checks live in
 * `checkFileWith` and `compile.ts`.
 */
export function parseFlagsTextWith(validate: SchemaValidator, text: string): ParseResult {
  const parsed = parseYamlText(text);
  if (parsed.problems.length > 0) return { problems: parsed.problems };
  const data = parsed.value;
  if (!validate(data)) {
    const reserved = reservedEnvironmentProblems((data as { environments?: unknown } | null)?.environments, "/environments");
    // The schema rejects reserved names too, with a less helpful message; the named one replaces it.
    const rest = (validate.errors ?? []).filter((e) => !(reserved.length > 0 && e.keyword === "not" && e.instancePath.startsWith("/environments/")));
    return { problems: [...reserved, ...(rest.length > 0 ? schemaProblems(rest) : [])] };
  }
  const file = data as FlagsFile;

  const problems: string[] = [];
  const expected = [...file.environments].sort();
  for (const [name, segment] of Object.entries(file.segments ?? {})) {
    for (const key of segment.keys) {
      if (isReference(key)) problems.push(`/segments/${name}: a segment cannot reference another segment ("${key}")`);
    }
  }
  for (const [name, flag] of Object.entries(file.flags)) {
    const defined = Object.keys(flag)
      .filter((k) => !FLAG_FIELDS.includes(k))
      .sort();
    if (flag["expires"] !== undefined) {
      if (flag["lifetime"] !== "temporary") problems.push(`/flags/${name}: expires is allowed only with lifetime: temporary`);
      else if (!isRealDate(String(flag["expires"]))) problems.push(`/flags/${name}/expires: "${String(flag["expires"])}" is not a real date (YYYY-MM-DD)`);
    }
    for (const env of expected) {
      if (!defined.includes(env)) problems.push(`/flags/${name}: missing environment "${env}"`);
    }
    const multivariate = isMultivariateFlag(flag);
    const hasNested = Object.values(file.segments ?? {}).some((s) => s.keys.some(isReference));
    for (const env of defined) {
      if (!expected.includes(env)) {
        problems.push(`/flags/${name}: environment "${env}" is not listed in environments`);
      }
      if (multivariate) continue;
      const state = flag[env] as { allow?: string[]; deny?: string[] };
      // Nested segment references are reported above; expanding would only repeat them.
      if (!hasNested) {
        for (const problem of expandState(state, file.segments).problems) problems.push(`/flags/${name}/${env}: ${problem}`);
      }
    }
    if (multivariate) {
      // Nested references are reported above; expanding the targets would only repeat them.
      problems.push(...multivariateFlagProblems(name, flag, hasNested ? [] : expected.filter((e) => defined.includes(e)), file.segments));
    } else {
      if (flagTypeOf(flag) !== "boolean") problems.push(`/flags/${name}: unknown type "${flagTypeOf(flag)}"`);
      problems.push(...booleanFlagProblems(name, flag, expected.filter((e) => defined.includes(e))));
    }
  }
  problems.push(...projectSizeProblems(file.flags));
  return problems.length > 0 ? { problems } : { data: file, problems };
}

/** Keys of a flag body that are not environments. */
export const FLAG_FIELDS: readonly string[] = ["description", "lifetime", "expires", "type", "variants", "off"];

export type CheckFile = (file: SourceFile) => { data?: FlagsFile; problems: string[] };

/** Validates one file and checks its name against the project. Returns problems prefixed with the file name. */
export function checkFileWith(
  parse: (text: string) => ParseResult,
  file: SourceFile,
): { data?: FlagsFile; problems: string[] } {
  const result = parse(file.text);
  const problems = result.problems.map((p) => `${file.name}: ${p}`);
  if (result.data) {
    const expected = file.name.replace(/\.yaml$/, "");
    if (result.data.project !== expected) {
      problems.push(
        `${file.name}: project "${result.data.project}" must equal the file name "${expected}"`,
      );
    }
  }
  return problems.length > 0 ? { problems } : { data: result.data as FlagsFile, problems };
}
