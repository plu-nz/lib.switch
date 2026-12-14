/**
 * Comment-preserving edits of flags files, shared by the CLI and the panel server. Runtime-neutral:
 * the validator is injected (`check`), so the CLI uses runtime Ajv and the Worker the standalone one.
 * Edits change the source text by node ranges, so comments and formatting stay byte-identical
 * outside the changed values.
 */
import { isMap, isScalar, parseDocument, type YAMLMap } from "yaml";
import { FLAG_RE, MAX_DESCRIPTION_LENGTH, MAX_FLAGS_PER_PROJECT, PROJECT_RE } from "../contract.js";
import { CompileError } from "./errors.js";
import { isMultivariateFlag } from "./multivariate.js";
import type { CheckFile, FlagsFile } from "./parse.js";

interface Edit {
  at: number;
  end: number;
  text: string;
}

function applyEdits(text: string, edits: Edit[]): string {
  let next = text;
  for (const e of [...edits].sort((x, y) => y.at - x.at)) next = next.slice(0, e.at) + e.text + next.slice(e.end);
  return next;
}

function eolOf(text: string): string {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

function lineStartOf(text: string, pos: number): number {
  return text.lastIndexOf("\n", pos - 1) + 1;
}

/** End of the line containing `pos`, before its line break. */
function lineEndOf(text: string, pos: number): number {
  const i = text.indexOf("\n", pos);
  if (i === -1) return text.length;
  return text[i - 1] === "\r" ? i - 1 : i;
}

/** End of the last content line of a node whose range may extend past its final line break. */
function nodeEndOf(text: string, rangeEnd: number): number {
  const at = rangeEnd > 0 && text[rangeEnd - 1] === "\n" ? rangeEnd - 1 : rangeEnd;
  return lineEndOf(text, at);
}
function validated(check: CheckFile, name: string, text: string): FlagsFile {
  const result = check({ name, text });
  if (!result.data) throw new CompileError(result.problems);
  return result.data;
}

/** Loads a file, checks it, and confirms it is the expected project. */
function load(check: CheckFile, name: string, text: string, project: string): FlagsFile {
  const data = validated(check, name, text);
  if (data.project !== project) {
    throw new CompileError([`${name}: project is "${data.project}", not "${project}"`]);
  }
  return data;
}

// ---- set ---------------------------------------------------------------------------------------

export interface SetOptions {
  /** File name such as "stock.yaml", used for the project check and messages. */
  name: string;
  project: string;
  env: string;
  flag: string;
  enabled?: boolean | undefined;
  rollout?: number | undefined;
  /** Multivariate flags: the variant served (replaces a `split`). */
  serve?: string | undefined;
  /** Multivariate flags: weights per variant, summing to 100 (replaces a `serve`). */
  split?: Record<string, number> | undefined;
  /** Multivariate flags: the whole `targets` map (variant to keys and `@segment` references); `{}` removes it. */
  targets?: Record<string, string[]> | undefined;
}

// ---- text of a multivariate state ---------------------------------------------------------------

/** A multivariate state as written in a flags file. */
export interface MultivariateStateInput {
  enabled: boolean;
  serve?: string | undefined;
  split?: Record<string, number> | undefined;
  targets?: Record<string, string[]> | undefined;
}

/** A variant name as a YAML scalar: plain, unless YAML would read it as a boolean or null. */
function nameText(name: string): string {
  return /^(true|false|null)$/.test(name) ? JSON.stringify(name) : name;
}

/** The canonical flow text of a multivariate state: `{ enabled: true, split: { a: 50, b: 50 }, targets: { a: ["k"] } }`. */
export function multivariateStateText(state: MultivariateStateInput): string {
  if (state.serve !== undefined && state.split !== undefined) {
    throw new CompileError(["a state cannot have both serve and split"]);
  }
  const parts = [`enabled: ${state.enabled}`];
  if (state.serve !== undefined) parts.push(`serve: ${nameText(state.serve)}`);
  if (state.split !== undefined) {
    parts.push(`split: { ${Object.entries(state.split).map(([name, weight]) => `${nameText(name)}: ${weight}`).join(", ")} }`);
  }
  const targets = Object.entries(state.targets ?? {}).filter(([, keys]) => keys.length > 0);
  if (targets.length > 0) {
    parts.push(`targets: { ${targets.map(([name, keys]) => `${nameText(name)}: [${keys.map((k) => JSON.stringify(k)).join(", ")}]`).join(", ")} }`);
  }
  return `{ ${parts.join(", ")} }`;
}

/** Changes `enabled`, `rollout` (boolean flags), `serve`, `split` and `targets` (multivariate flags) of one flag and environment, and re-validates the result. */
export function setFlagWith(check: CheckFile, text: string, opts: SetOptions): string {
  const variantEdit = opts.serve !== undefined || opts.split !== undefined || opts.targets !== undefined;
  if (opts.enabled === undefined && opts.rollout === undefined && !variantEdit) {
    throw new CompileError(["nothing to set: pass --enabled, --rollout, --serve, --split or --targets"]);
  }
  if (opts.serve !== undefined && opts.split !== undefined) {
    throw new CompileError(["pass either --serve or --split, not both"]);
  }
  if (opts.rollout !== undefined && !(Number.isInteger(opts.rollout) && opts.rollout >= 0 && opts.rollout <= 100)) {
    throw new CompileError(["--rollout must be an integer from 0 to 100"]);
  }
  const before = load(check, opts.name, text, opts.project);
  if (!before.environments.includes(opts.env)) {
    throw new CompileError([`${opts.name}: unknown environment "${opts.env}"`]);
  }
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const body = before.flags[opts.flag] ?? {};
  const multivariate = isMultivariateFlag(body);
  if (multivariate && opts.rollout !== undefined) {
    throw new CompileError([`${opts.name}: ${opts.flag} is a multivariate flag and has no rollout; use serve, split or targets`]);
  }
  if (!multivariate && variantEdit) {
    throw new CompileError([`${opts.name}: ${opts.flag} is a boolean flag; serve, split and targets apply to multivariate flags`]);
  }
  const doc = parseDocument(text, { uniqueKeys: true });
  const state = doc.getIn(["flags", opts.flag, opts.env], true);
  if (!isMap(state)) throw new CompileError([`${opts.name}: ${opts.flag}.${opts.env} is not a mapping`]);
  if (variantEdit) {
    // The state is rewritten whole, in the canonical flow form.
    const range = state.range;
    if (!range) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${opts.env}`]);
    const was = (body[opts.env] ?? {}) as MultivariateStateInput;
    const rule = opts.serve !== undefined ? { serve: opts.serve } : opts.split !== undefined ? { split: opts.split } : { serve: was.serve, split: was.split };
    const targets = opts.targets !== undefined ? opts.targets : was.targets;
    const written = multivariateStateText({ enabled: opts.enabled ?? was.enabled, ...rule, targets });
    const next = applyEdits(text, [{ at: range[0], end: state.flow ? range[1] : nodeEndOf(text, range[1]), text: written }]);
    validated(check, opts.name, next);
    return next;
  }
  const edits: Edit[] = [];
  const eol = eolOf(text);
  // A new key is inserted before the first one, so a trailing `allow`/`deny` list is never in the way.
  const firstItem = state.items[0];
  const apply = (key: string, value: string): void => {
    const pair = state.items.find((i) => isScalar(i.key) && i.key.value === key);
    const node = pair?.value;
    if (pair && isScalar(node) && node.range) {
      edits.push({ at: node.range[0], end: node.range[1], text: value });
      return;
    }
    const keyRange = firstItem && isScalar(firstItem.key) ? firstItem.key.range : undefined;
    if (!keyRange) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${opts.env}`]);
    if (state.flow) {
      edits.push({ at: keyRange[0], end: keyRange[0], text: `${key}: ${value}, ` });
    } else {
      const indent = text.slice(lineStartOf(text, keyRange[0]), keyRange[0]);
      edits.push({ at: keyRange[0], end: keyRange[0], text: `${key}: ${value}${eol}${indent}` });
    }
  };
  if (opts.enabled !== undefined) apply("enabled", String(opts.enabled));
  if (opts.rollout !== undefined) apply("rollout", String(opts.rollout));
  const next = applyEdits(text, edits);
  validated(check, opts.name, next);
  return next;
}

// ---- create, describe, delete a flag ------------------------------------------------------------

export interface FlagState {
  enabled: boolean;
  /** Integer 0 to 100; omitted means 100. Boolean flags only. */
  rollout?: number | undefined;
  /** Multivariate flags only. */
  serve?: string | undefined;
  split?: Record<string, number> | undefined;
  targets?: Record<string, string[]> | undefined;
}

export interface CreateFlagOptions {
  name: string;
  project: string;
  flag: string;
  description: string;
  /** Written after the description when given. `expires` needs `temporary`. */
  lifetime?: "temporary" | "permanent" | undefined;
  expires?: string | undefined;
  /** A string or number flag (0.9); JSON flags are written in YAML. Needs `variants` and `off`. */
  type?: "string" | "number" | undefined;
  variants?: Record<string, string | number> | undefined;
  off?: string | undefined;
  /** Initial state per environment; missing environments are off (and serve `off` on a multivariate flag). */
  states?: Record<string, FlagState> | undefined;
}

function flagsMapOf(doc: ReturnType<typeof parseDocument>, name: string): YAMLMap {
  const flags = doc.get("flags", true);
  if (!isMap(flags) || !flags.range) throw new CompileError([`${name}: flags is not a mapping`]);
  return flags;
}

function checkFlagName(flag: string): void {
  if (!FLAG_RE.test(flag)) throw new CompileError([`invalid flag name "${flag}"`]);
}

function checkDescription(description: string): void {
  if (description.length < 1 || description.length > MAX_DESCRIPTION_LENGTH) {
    throw new CompileError([`description must be 1 to ${MAX_DESCRIPTION_LENGTH} characters`]);
  }
}

function stateText(state: FlagState): string {
  if (state.serve !== undefined || state.split !== undefined || state.targets !== undefined) {
    if (state.rollout !== undefined) throw new CompileError(["a multivariate state cannot have rollout"]);
    return multivariateStateText({ enabled: state.enabled, serve: state.serve, split: state.split, targets: state.targets });
  }
  const rollout = state.rollout;
  if (rollout !== undefined && !(Number.isInteger(rollout) && rollout >= 0 && rollout <= 100)) {
    throw new CompileError(["rollout must be an integer from 0 to 100"]);
  }
  return rollout === undefined || rollout === 100
    ? `{ enabled: ${state.enabled} }`
    : `{ enabled: ${state.enabled}, rollout: ${rollout} }`;
}

/** Adds a flag at the end of `flags:`. */
export function createFlagWith(check: CheckFile, text: string, opts: CreateFlagOptions): string {
  checkFlagName(opts.flag);
  checkDescription(opts.description);
  const before = load(check, opts.name, text, opts.project);
  if (Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: flag "${opts.flag}" already exists`]);
  }
  if (Object.keys(before.flags).length >= MAX_FLAGS_PER_PROJECT) {
    throw new CompileError([`${opts.name}: a project holds at most ${MAX_FLAGS_PER_PROJECT} flags`]);
  }
  for (const env of Object.keys(opts.states ?? {})) {
    if (!before.environments.includes(env)) throw new CompileError([`${opts.name}: unknown environment "${env}"`]);
  }
  const eol = eolOf(text);
  const doc = parseDocument(text, { uniqueKeys: true });
  const flags = flagsMapOf(doc, opts.name);
  const first = flags.items[0];
  const firstKey = first && isScalar(first.key) ? first.key.range : undefined;
  const indent = firstKey ? text.slice(lineStartOf(text, firstKey[0]), firstKey[0]) : "  ";
  const lines = [
    `${indent}${opts.flag}:`,
    `${indent}  description: ${JSON.stringify(opts.description)}`,
    ...(opts.lifetime === undefined ? [] : [`${indent}  lifetime: ${opts.lifetime}`]),
    ...(opts.expires === undefined ? [] : [`${indent}  expires: ${opts.expires}`]),
    ...(opts.type === undefined
      ? []
      : [
          `${indent}  type: ${opts.type}`,
          `${indent}  variants:`,
          ...Object.entries(opts.variants ?? {}).map(
            ([name, value]) => `${indent}    ${nameText(name)}: ${typeof value === "string" ? JSON.stringify(value) : String(value)}`,
          ),
          ...(opts.off === undefined ? [] : [`${indent}  off: ${nameText(opts.off)}`]),
        ]),
    ...before.environments.map((env) => {
      const given = opts.states?.[env];
      const initial = given ?? (opts.type !== undefined && opts.off !== undefined ? { enabled: false, serve: opts.off } : { enabled: false });
      return `${indent}  ${env}: ${stateText(initial)}`;
    }),
  ];
  const block = lines.join(eol);
  let next: string;
  if (flags.items.length === 0) {
    // `flags: {}`: replace the empty flow mapping by a block.
    let at = flags.range?.[0] ?? 0;
    while (at > 0 && (text[at - 1] === " " || text[at - 1] === "\t")) at--;
    next = applyEdits(text, [{ at, end: flags.range?.[1] ?? at, text: eol + block }]);
  } else if (flags.flow) {
    throw new CompileError([`${opts.name}: flags written in flow style cannot be edited; use block style`]);
  } else {
    const at = nodeEndOf(text, flags.range?.[1] ?? text.length);
    next = applyEdits(text, [{ at, end: at, text: eol + block }]);
  }
  validated(check, opts.name, next);
  return next;
}

/** Replaces the description of a flag. */
export function describeFlagWith(
  check: CheckFile,
  text: string,
  opts: { name: string; project: string; flag: string; description: string },
): string {
  checkDescription(opts.description);
  const before = load(check, opts.name, text, opts.project);
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const doc = parseDocument(text, { uniqueKeys: true });
  const node = doc.getIn(["flags", opts.flag, "description"], true);
  if (!isScalar(node) || !node.range) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.description`]);
  const next = applyEdits(text, [{ at: node.range[0], end: node.range[1], text: JSON.stringify(opts.description) }]);
  const after = validated(check, opts.name, next);
  if (after.flags[opts.flag]?.["description"] !== opts.description) {
    throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.description`]);
  }
  return next;
}

export interface LifecycleOptions {
  name: string;
  project: string;
  flag: string;
  /** Absent leaves the field alone; `null` removes it. */
  lifetime?: "temporary" | "permanent" | null | undefined;
  expires?: string | null | undefined;
}

/**
 * Sets or removes `lifetime` and `expires` of a flag. New fields go right after `description`
 * (`lifetime` before `expires`); existing ones are replaced in place, so comments around them stay.
 */
export function setLifecycleWith(check: CheckFile, text: string, opts: LifecycleOptions): string {
  const before = load(check, opts.name, text, opts.project);
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const doc = parseDocument(text, { uniqueKeys: true });
  const body = doc.getIn(["flags", opts.flag], true);
  if (!isMap(body) || body.flow) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
  const pairOf = (key: string) => body.items.find((i) => isScalar(i.key) && i.key.value === key);
  const description = pairOf("description");
  const descriptionKey = description && isScalar(description.key) ? description.key.range : undefined;
  const descriptionValue = description && isScalar(description.value) ? description.value.range : undefined;
  if (!descriptionKey || !descriptionValue) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
  const indent = text.slice(lineStartOf(text, descriptionKey[0]), descriptionKey[0]);
  const eol = eolOf(text);
  const edits: Edit[] = [];
  /** Lines to insert after a given position (end of a line), merged so two inserts never share a position. */
  const inserts = new Map<number, string[]>();
  const insertAfter = (at: number, line: string): void => void inserts.set(at, [...(inserts.get(at) ?? []), line]);
  const afterDescription = nodeEndOf(text, descriptionValue[1]);
  const wanted: [string, string | null | undefined][] = [
    ["lifetime", opts.lifetime],
    ["expires", opts.expires],
  ];
  for (const [key, value] of wanted) {
    if (value === undefined) continue;
    const pair = pairOf(key);
    const keyRange = pair && isScalar(pair.key) ? pair.key.range : undefined;
    const valueRange = pair && isScalar(pair.value) ? pair.value.range : undefined;
    if (pair && keyRange && valueRange) {
      if (value === null) {
        // Remove the whole line of the pair.
        let end = lineEndOf(text, valueRange[1] > 0 ? valueRange[1] - 1 : 0);
        if (text[end] === "\r") end++;
        if (text[end] === "\n") end++;
        edits.push({ at: lineStartOf(text, keyRange[0]), end, text: "" });
      } else {
        edits.push({ at: valueRange[0], end: valueRange[1], text: value });
      }
    } else if (value !== null) {
      // After lifetime when that line exists, otherwise after the description.
      const lifetimePair = key === "expires" ? pairOf("lifetime") : undefined;
      const lifetimeValue = lifetimePair && isScalar(lifetimePair.value) ? lifetimePair.value.range : undefined;
      insertAfter(lifetimeValue ? lineEndOf(text, lifetimeValue[1] > 0 ? lifetimeValue[1] - 1 : 0) : afterDescription, `${indent}${key}: ${value}`);
    }
  }
  for (const [at, lines] of inserts) edits.push({ at, end: at, text: lines.map((l) => eol + l).join("") });
  const next = applyEdits(text, edits);
  const after = validated(check, opts.name, next);
  const flag = after.flags[opts.flag] ?? {};
  for (const [key, value] of wanted) {
    if (value === undefined) continue;
    if ((value === null ? undefined : value) !== flag[key]) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${key}`]);
  }
  return next;
}

/** Removes a flag, with the comment lines directly above it. */
export function deleteFlagWith(
  check: CheckFile,
  text: string,
  opts: { name: string; project: string; flag: string },
): string {
  const before = load(check, opts.name, text, opts.project);
  if (!Object.hasOwn(before.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }
  const doc = parseDocument(text, { uniqueKeys: true });
  const flags = flagsMapOf(doc, opts.name);
  const index = flags.items.findIndex((i) => isScalar(i.key) && i.key.value === opts.flag);
  const pair = flags.items[index];
  const keyRange = pair && isScalar(pair.key) ? pair.key.range : undefined;
  const valueRange = pair && isMap(pair.value) ? pair.value.range : undefined;
  if (!pair || !keyRange || !valueRange) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
  const commentOnly = (from: number): boolean => /^[ \t]*#/.test(text.slice(from, lineEndOf(text, from)));
  let next: string;
  if (flags.items.length === 1) {
    // The only flag: leave an empty mapping behind.
    const valueNode = pair.value;
    if (!isMap(valueNode)) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
    const parent = flags.range;
    if (!parent) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}`]);
    let at = parent[0];
    while (at > 0 && (text[at - 1] === " " || text[at - 1] === "\t" || text[at - 1] === "\n" || text[at - 1] === "\r")) at--;
    next = applyEdits(text, [{ at, end: nodeEndOf(text, valueRange[1]), text: " {}" }]);
  } else {
    let start = lineStartOf(text, keyRange[0]);
    while (start > 0 && commentOnly(lineStartOf(text, start - 1))) start = lineStartOf(text, start - 1);
    const nextPair = flags.items[index + 1];
    const nextKey = nextPair && isScalar(nextPair.key) ? nextPair.key.range : undefined;
    let end: number;
    if (nextKey) {
      end = lineStartOf(text, nextKey[0]);
      while (end > start && commentOnly(lineStartOf(text, end - 1))) end = lineStartOf(text, end - 1);
    } else {
      end = nodeEndOf(text, valueRange[1]);
      if (text[end] === "\r") end++;
      if (text[end] === "\n") end++;
    }
    next = applyEdits(text, [{ at: start, end, text: "" }]);
  }
  validated(check, opts.name, next);
  return next;
}

// ---- create a project file ----------------------------------------------------------------------

/** Text of a new flags file with no flags yet. */
export function renderProjectFile(check: CheckFile, project: string, environments: readonly string[]): string {
  if (!PROJECT_RE.test(project)) throw new CompileError([`invalid project name "${project}"`]);
  const text = `project: ${project}\nenvironments: [${environments.join(", ")}]\nflags: {}\n`;
  validated(check, `${project}.yaml`, text);
  return text;
}
