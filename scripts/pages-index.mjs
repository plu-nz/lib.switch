// Builds the PEP 503 package index served on GitHub Pages from the list of GitHub releases.
// Usage: node scripts/pages-index.mjs <releases.json> <outdir> [--requires-python ">=3.11"]
// <releases.json> is the output of `gh api --paginate --slurp repos/<owner>/<name>/releases`
// (an array of pages) or a plain array of releases. Writes <outdir>/index.html,
// <outdir>/simple/index.html and <outdir>/simple/plunz-switch/index.html. Every release that has a
// wheel or sdist of plunz-switch contributes its files, with `#sha256=` fragments, so the index
// accumulates all released versions. No dependencies.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PROJECT = "plunz-switch";
const FILE_RE = /^plunz_switch-[0-9A-Za-z.!+]+(?:-py3-none-any\.whl|\.tar\.gz)$/;
const HEX64 = /^[0-9a-f]{64}$/;

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Flattens `gh api --paginate --slurp` output (pages of releases) into a list of releases. */
export function flattenReleases(data) {
  if (!Array.isArray(data)) throw new Error("releases: expected an array");
  return data.flatMap((item) => (Array.isArray(item) ? item : [item]));
}

async function sha256Of(asset, assets, fetchText) {
  if (typeof asset.digest === "string" && asset.digest.startsWith("sha256:")) {
    const hex = asset.digest.slice(7).toLowerCase();
    if (HEX64.test(hex)) return hex;
  }
  const sidecar = assets.find((a) => a.name === `${asset.name}.sha256`);
  if (!sidecar) throw new Error(`${asset.name}: no digest and no ${asset.name}.sha256 asset`);
  const hex = (await fetchText(sidecar.browser_download_url)).trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  if (!HEX64.test(hex)) throw new Error(`${sidecar.name}: not a SHA-256 file`);
  return hex;
}

/** The files of every non-draft release, sorted by file name: [{ name, url, sha256 }]. */
export async function collectFiles(releases, fetchText) {
  const files = [];
  for (const release of releases) {
    if (release.draft) continue;
    const assets = release.assets ?? [];
    for (const asset of assets) {
      if (!FILE_RE.test(asset.name ?? "")) continue;
      files.push({
        name: asset.name,
        url: asset.browser_download_url,
        sha256: await sha256Of(asset, assets, fetchText),
      });
    }
  }
  const seen = new Set();
  for (const f of files) {
    if (seen.has(f.name)) throw new Error(`${f.name}: appears in more than one release`);
    seen.add(f.name);
  }
  return files.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

const page = (title, body) =>
  `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="pypi:repository-version" content="1.0">\n<title>${escapeHtml(title)}</title>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;

export function renderIndexes(files, requiresPython = ">=3.11") {
  const links = files
    .map(
      (f) =>
        `<a href="${escapeHtml(f.url)}#sha256=${f.sha256}" data-requires-python="${escapeHtml(requiresPython)}">${escapeHtml(f.name)}</a><br>`,
    )
    .join("\n");
  return {
    "index.html": page(
      "Switch package index",
      `<h1>Switch package index</h1>\n<p>Use <code>simple/</code> as an explicit index for <code>${PROJECT}</code>; see the repository for the install commands.</p>\n<a href="simple/">simple/</a>`,
    ),
    "simple/index.html": page("Simple index", `<a href="${PROJECT}/">${PROJECT}</a>`),
    [`simple/${PROJECT}/index.html`]: page(`Links for ${PROJECT}`, `<h1>Links for ${PROJECT}</h1>\n${links}`),
  };
}

export async function buildIndex(releases, outdir, { requiresPython, fetchText } = {}) {
  const files = await collectFiles(releases, fetchText ?? (async (url) => (await fetch(url)).text()));
  if (files.length === 0) throw new Error("no release has a plunz-switch wheel or sdist; not publishing an empty index");
  for (const [path, html] of Object.entries(renderIndexes(files, requiresPython))) {
    const target = join(outdir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, html);
  }
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, outdir, flag, value] = process.argv.slice(2);
  if (!input || !outdir || (flag !== undefined && (flag !== "--requires-python" || !value))) {
    process.stderr.write('usage: node scripts/pages-index.mjs <releases.json> <outdir> [--requires-python ">=3.11"]\n');
    process.exit(2);
  }
  try {
    const releases = flattenReleases(JSON.parse(readFileSync(input, "utf8")));
    const files = await buildIndex(releases, outdir, { requiresPython: value });
    process.stdout.write(`${files.length} files in ${PROJECT}\n`);
  } catch (error) {
    process.stderr.write(`::error::${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
