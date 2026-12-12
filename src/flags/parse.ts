/** Runtime-neutral parsing and validation of flags files. The schema validator is injected. */
import type { ErrorObject } from "ajv";
import { parseDocument, visit } from "yaml";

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
export type SchemaValidator = ((data: unknown) => boolean) & { errors?: ErrorObject[] | null };

/** Parses YAML text; duplicate keys, anchors and aliases are errors. */
export function parseYamlText(text: string): { value?: unknown; problems: string[] } {
  const doc = parseDocument(text, { uniqueKeys: true });
  if (doc.errors.length > 0) {
    return { problems: doc.errors.map((e) => `YAML: ${e.message.replace(/\s+/g, " ")}`) };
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

/**
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it with `validate`,
 * and runs the cross-checks that a schema cannot express: every flag defines exactly the listed
 * environments. Filename and uniqueness checks live in `checkFileWith` and `compile.ts`.
 */
export function parseFlagsTextWith(validate: SchemaValidator, text: string): ParseResult {
  const parsed = parseYamlText(text);
  if (parsed.problems.length > 0) return { problems: parsed.problems };
  const data = parsed.value;
  if (!validate(data)) return { problems: schemaProblems(validate.errors) };
  const file = data as FlagsFile;

  const problems: string[] = [];
  const expected = [...file.environments].sort();
  for (const [name, flag] of Object.entries(file.flags)) {
    const defined = Object.keys(flag)
      .filter((k) => k !== "description")
      .sort();
    for (const env of expected) {
      if (!defined.includes(env)) problems.push(`/flags/${name}: missing environment "${env}"`);
    }
    for (const env of defined) {
      if (!expected.includes(env)) {
        problems.push(`/flags/${name}: environment "${env}" is not listed in environments`);
      }
      const { allow, deny } = flag[env] as { allow?: string[]; deny?: string[] };
      if (allow && deny) {
        const denied = new Set(deny);
        if (allow.some((k) => denied.has(k))) problems.push(`/flags/${name}/${env}: a key is in both allow and deny`);
      }
    }
  }
  return problems.length > 0 ? { problems } : { data: file, problems };
}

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
