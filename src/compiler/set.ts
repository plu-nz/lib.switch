import { isMap, isScalar, parseDocument } from "yaml";
import { checkFile } from "./compile.js";
import { CompileError } from "./compile.js";

export interface SetOptions {
  /** File name such as "stock.yaml", used for the project check and messages. */
  name: string;
  project: string;
  env: string;
  flag: string;
  enabled?: boolean | undefined;
  rollout?: number | undefined;
}

/**
 * Changes `enabled` and/or `rollout` for one flag and environment, keeping comments
 * and formatting (YAML Document API), and re-validates the result.
 */
export function setFlag(text: string, opts: SetOptions): string {
  if (opts.enabled === undefined && opts.rollout === undefined) {
    throw new CompileError(["nothing to set: pass --enabled and/or --rollout"]);
  }
  if (opts.rollout !== undefined && !(Number.isInteger(opts.rollout) && opts.rollout >= 0 && opts.rollout <= 100)) {
    throw new CompileError(["--rollout must be an integer from 0 to 100"]);
  }
  const before = checkFile({ name: opts.name, text });
  if (!before.data) throw new CompileError(before.problems);
  if (before.data.project !== opts.project) {
    throw new CompileError([`${opts.name}: project is "${before.data.project}", not "${opts.project}"`]);
  }
  if (!before.data.environments.includes(opts.env)) {
    throw new CompileError([`${opts.name}: unknown environment "${opts.env}"`]);
  }
  if (!Object.hasOwn(before.data.flags, opts.flag)) {
    throw new CompileError([`${opts.name}: unknown flag "${opts.flag}"`]);
  }

  const doc = parseDocument(text, { uniqueKeys: true });
  const state = doc.getIn(["flags", opts.flag, opts.env], true);
  if (!isMap(state)) throw new CompileError([`${opts.name}: ${opts.flag}.${opts.env} is not a mapping`]);

  // Edit the source text by node ranges so comments, spacing and flow/block
  // style stay byte-identical outside the changed values.
  const edits: { at: number; end: number; text: string }[] = [];
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lastItem = state.items[state.items.length - 1];
  const lastValue = lastItem && isScalar(lastItem.value) ? lastItem.value : undefined;

  const apply = (key: string, value: string): void => {
    const pair = state.items.find((i) => isScalar(i.key) && i.key.value === key);
    const node = pair?.value;
    if (pair && isScalar(node) && node.range) {
      edits.push({ at: node.range[0], end: node.range[1], text: value });
      return;
    }
    if (!lastItem || !lastValue?.range) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${opts.env}`]);
    if (state.flow) {
      edits.push({ at: lastValue.range[1], end: lastValue.range[1], text: `, ${key}: ${value}` });
    } else {
      const keyRange = isScalar(lastItem.key) ? lastItem.key.range : undefined;
      if (!keyRange) throw new CompileError([`${opts.name}: cannot edit ${opts.flag}.${opts.env}`]);
      const lineStart = text.lastIndexOf("\n", keyRange[0]) + 1;
      const indent = text.slice(lineStart, keyRange[0]);
      let lineEnd = text.indexOf("\n", lastValue.range[1]);
      if (lineEnd === -1) lineEnd = text.length;
      else if (text[lineEnd - 1] === "\r") lineEnd -= 1;
      edits.push({ at: lineEnd, end: lineEnd, text: `${eol}${indent}${key}: ${value}` });
    }
  };
  if (opts.enabled !== undefined) apply("enabled", String(opts.enabled));
  if (opts.rollout !== undefined) apply("rollout", String(opts.rollout));

  let next = text;
  for (const e of edits.sort((x, y) => y.at - x.at)) next = next.slice(0, e.at) + e.text + next.slice(e.end);

  const after = checkFile({ name: opts.name, text: next });
  if (!after.data) throw new CompileError(after.problems);
  return next;
}
