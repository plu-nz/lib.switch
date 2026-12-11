import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Resolves the design tokens of both themes from the real CSS (the design system's and the panel's)
// and checks WCAG contrast of every text and control pair the panel uses.
const system = readFileSync("node_modules/@plunz/storybook/dist/styles.css", "utf8");
const panel = readFileSync("src/panel-ui/src/styles.css", "utf8");

function declarations(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) out[m[1] as string] = (m[2] as string).trim();
  return out;
}
function blockAfter(css: string, opener: string): string {
  const start = css.indexOf(opener);
  if (start === -1) throw new Error(`missing ${opener}`);
  const open = css.indexOf("{", start);
  return css.slice(open + 1, css.indexOf("}", open));
}
const dark = {
  ...declarations(blockAfter(system, ".plz-theme{")),
  ...declarations(blockAfter(panel, ".sw-app {")),
};
const light = {
  ...dark,
  ...declarations(blockAfter(system, "prefers-color-scheme:light){.plz-theme[data-plz-mode=system]")),
  ...declarations(blockAfter(panel, '.sw-app.plz-theme[data-plz-mode="system"]')),
};
function resolve(tokens: Record<string, string>, name: string): string {
  let value = tokens[name];
  for (let i = 0; i < 6 && value?.startsWith("var("); i++) value = tokens[value.slice(4, -1).trim()];
  if (value && /^#[0-9a-f]{3}$/i.test(value)) value = `#${[...value.slice(1)].map((c) => c + c).join("")}`;
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`cannot resolve ${name}: ${value}`);
  return value;
}
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio]. 4.5 for text, 3 for borders, controls and disabled labels.
const PAIRS: [string, string, number][] = [
  ["--plz-text", "--plz-bg", 4.5],
  ["--plz-text", "--plz-surface", 4.5],
  ["--plz-muted", "--plz-bg", 4.5],
  ["--plz-muted", "--plz-surface", 4.5],
  ["--sw-on-text", "--plz-surface", 4.5],
  ["--sw-link", "--plz-surface", 4.5],
  ["--sw-link", "--plz-bg", 4.5],
  ["--sw-danger", "--plz-surface", 4.5],
  ["--plz-on-accent", "--plz-accent", 4.5],
  ["--sw-disabled-text", "--sw-disabled-bg", 3],
  ["--sw-track-off", "--plz-surface", 3],
  ["--sw-track-on", "--plz-surface", 3],
  ["--sw-thumb-off", "--sw-track-off", 3],
  ["--sw-thumb-on", "--sw-track-on", 3],
  ["--sw-border", "--plz-surface", 3],
  ["--sw-border", "--plz-bg", 3],
  ["--sw-purple", "--plz-surface", 3],
  ["--sw-danger", "--plz-bg", 3],
  ["--plz-focus", "--plz-surface", 3],
  ["--plz-subtle", "--plz-surface", 3],
];

describe.each([
  ["dark", dark],
  ["light", light],
] as const)("panel colors, %s theme", (_name, tokens) => {
  it.each(PAIRS)("%s on %s is at least %s:1", (fg, bg, min) => {
    expect(contrast(resolve(tokens, fg), resolve(tokens, bg))).toBeGreaterThanOrEqual(min);
  });
});
