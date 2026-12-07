// Fails when the committed dist/ differs from a fresh build.
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDist } from "./build.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const committed = join(root, "dist");

function snapshot(dir) {
  const files = new Map();
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.set(relative(dir, full), readFileSync(full, "utf8"));
    }
  };
  walk(dir);
  return files;
}

let exists = true;
try {
  exists = statSync(committed).isDirectory();
} catch {
  exists = false;
}
if (!exists) {
  console.error("dist/ is missing. Run `pnpm build` and commit the result.");
  process.exit(1);
}

const tmp = mkdtempSync(join(tmpdir(), "switch-dist-"));
try {
  await buildDist(tmp);
  const fresh = snapshot(tmp);
  const have = snapshot(committed);
  const problems = [];
  for (const [name, content] of fresh) {
    if (!have.has(name)) problems.push(`missing: ${name}`);
    else if (have.get(name) !== content) problems.push(`stale: ${name}`);
  }
  for (const name of have.keys()) if (!fresh.has(name)) problems.push(`extra: ${name}`);
  if (problems.length > 0) {
    console.error(`dist/ is stale. Run \`pnpm build\` and commit the result.\n${problems.join("\n")}`);
    process.exit(1);
  }
  console.log(`dist/ is fresh (${fresh.size} files).`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
