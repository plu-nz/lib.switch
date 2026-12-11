/// <reference types="node" />
import { readFileSync } from "node:fs";
import type { ErrorObject } from "ajv";
import { Ajv2020 } from "ajv/dist/2020.js";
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

const schema: object = JSON.parse(
  readFileSync(new URL("../../schema/flags.schema.json", import.meta.url), "utf8"),
);
const validateSchema = new Ajv2020({ allErrors: true, strict: true }).compile<FlagsFile>(schema);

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
 * Parses YAML text (duplicate keys, anchors and aliases are errors), validates it against the JSON
 * Schema, and runs the cross-checks that a schema cannot express: every flag
 * defines exactly the listed environments. Filename and uniqueness checks live
 * in `compile.ts` because they need more than one file.
 */
export function parseFlagsText(text: string): ParseResult {
  const parsed = parseYamlText(text);
  if (parsed.problems.length > 0) return { problems: parsed.problems };
  const data = parsed.value;
  if (!validateSchema(data)) return { problems: schemaProblems(validateSchema.errors) };

  const problems: string[] = [];
  const expected = [...data.environments].sort();
  for (const [name, flag] of Object.entries(data.flags)) {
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
    }
  }
  return problems.length > 0 ? { problems } : { data, problems };
}
