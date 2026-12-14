/**
 * Segments: named lists of rollout keys, declared once per project file and referenced from `allow`
 * and `deny` as `@name`. The compiler expands them in place, so snapshots and rules never see them.
 * Runtime-neutral.
 */
import { MAX_LIST_KEYS, SEGMENT_REF_RE } from "../contract.js";

export interface SegmentDef {
  description: string;
  keys: string[];
}

/** Segment name to definition. */
export type Segments = Record<string, SegmentDef>;

/** True for an `allow`/`deny` item that is a segment reference candidate (it starts with `@`). */
export function isReference(item: string): boolean {
  return item.startsWith("@");
}

export interface ExpandedList {
  /** Distinct keys, in order of first appearance (callers sort). */
  keys: string[];
  /** Names (without `@`) of the segments referenced, sorted and distinct. */
  segments: string[];
  /** For a key reached only through segments: the segments it came from. */
  via: Map<string, string[]>;
  problems: string[];
}

/** Expands the segment references of one `allow` or `deny` list. `label` names the list in messages. */
export function expandList(label: string, items: readonly string[] | undefined, segments: Segments | undefined): ExpandedList {
  const keys: string[] = [];
  const seen = new Set<string>();
  const referenced = new Set<string>();
  const direct = new Set<string>();
  const via = new Map<string, string[]>();
  const problems: string[] = [];
  const add = (key: string, from: string | undefined): void => {
    if (from === undefined) direct.add(key);
    else via.set(key, [...(via.get(key) ?? []), from]);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  };
  for (const item of items ?? []) {
    if (!isReference(item)) {
      add(item, undefined);
      continue;
    }
    if (!SEGMENT_REF_RE.test(item)) {
      problems.push(`${label} has "${item}", which is not a segment reference (@ followed by a segment name)`);
      continue;
    }
    const name = item.slice(1);
    const segment = segments !== undefined && Object.hasOwn(segments, name) ? segments[name] : undefined;
    if (!segment) {
      problems.push(`${label} references unknown segment "${item}"`);
      continue;
    }
    referenced.add(name);
    for (const key of segment.keys) add(key, name);
  }
  for (const key of direct) via.delete(key);
  if (keys.length > MAX_LIST_KEYS) {
    problems.push(`${label} holds more than ${MAX_LIST_KEYS} keys after expanding segments`);
  }
  return { keys, segments: [...referenced].sort(), via, problems };
}

export interface ExpandedState {
  allow: string[];
  deny: string[];
  allowSegments: string[];
  denySegments: string[];
  /** Problems of references, sizes, and overlap, each starting with the list or key concerned. */
  problems: string[];
}

/** Expands both lists of a state and checks that no key is in both. */
export function expandState(state: { allow?: readonly string[]; deny?: readonly string[] }, segments: Segments | undefined): ExpandedState {
  const allow = expandList("allow", state.allow, segments);
  const deny = expandList("deny", state.deny, segments);
  const problems = [...allow.problems, ...deny.problems];
  if (problems.length === 0) {
    const denied = new Set(deny.keys);
    const clash = allow.keys.find((k) => denied.has(k));
    if (clash !== undefined) {
      const names = [...new Set([...(allow.via.get(clash) ?? []), ...(deny.via.get(clash) ?? [])])].sort();
      const where = names.length === 0 ? "" : ` (through segment${names.length === 1 ? "" : "s"} ${names.map((n) => `"${n}"`).join(", ")})`;
      problems.push(`a key is in both allow and deny${where}`);
    }
  }
  return {
    allow: allow.keys,
    deny: deny.keys,
    allowSegments: allow.segments,
    denySegments: deny.segments,
    problems,
  };
}
