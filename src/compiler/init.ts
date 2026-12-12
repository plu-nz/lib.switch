/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CONFIG_FILE, CONFIG_RUNTIMES } from "../contract.js";
import { CompileError } from "./compile.js";
import { parseConfigText } from "./config.js";
import { renderInstance, type InstanceAnswers, type InstanceRuntime } from "./templates.js";
import { parseFlagsText } from "./validate.js";

/** Raw answers, as typed or passed by flag. `undefined` means not answered. */
export interface RawAnswers {
  repository?: string | undefined;
  address?: string | undefined;
  workerName?: string | undefined;
  accountIdVar?: string | undefined;
  project?: string | undefined;
  environments?: string | undefined;
  owner?: string | undefined;
  runtime?: string | undefined;
}

export const INIT_DEFAULTS = {
  workerName: "switch",
  accountIdVar: "CLOUDFLARE_ACCOUNT_ID",
  project: "example",
  environments: "dev,prod",
} as const;

const OWNER_RE = /^@[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})(?:\/[A-Za-z0-9._-]{1,100})?$/;

/** Version of this package: the engine release that an instance pins. */
export function packageVersion(): string {
  const pkg = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  ) as { version: string };
  return pkg.version;
}

/** Fills the defaults, validates every answer, and returns the answers or the problems. */
export function resolveAnswers(raw: RawAnswers): { answers?: InstanceAnswers; problems: string[] } {
  const repository = (raw.repository ?? "").trim();
  const owner = (raw.owner ?? "").trim();
  const runtime = (raw.runtime ?? "cloudflare").trim();
  const answers: InstanceAnswers = {
    runtime: runtime as InstanceRuntime,
    repository,
    address: (raw.address ?? "").trim().replace(/\/+$/, ""),
    workerName: (raw.workerName ?? INIT_DEFAULTS.workerName).trim(),
    accountIdVar: (raw.accountIdVar ?? INIT_DEFAULTS.accountIdVar).trim(),
    project: (raw.project ?? INIT_DEFAULTS.project).trim(),
    environments: (raw.environments ?? INIT_DEFAULTS.environments)
      .split(",")
      .map((e) => e.trim()),
    owner,
  };
  const problems: string[] = [];
  if (!CONFIG_RUNTIMES.includes(runtime)) problems.push(`runtime: "${runtime}" must be one of ${CONFIG_RUNTIMES.join(", ")}`);
  if (raw.owner === undefined) {
    problems.push("owner: required; pass --owner <@user or @org/team> (CODEOWNERS rejects a bare organization)");
  } else if (!OWNER_RE.test(answers.owner)) {
    problems.push(`owner: "${answers.owner}" must look like @user or @org/team (a bare organization is not a valid owner)`);
  }
  // Render the files of the answers and validate them with the same schemas `switch check` uses.
  let files: Record<string, string> = {};
  try {
    files = renderInstance(answers, "0.0.0");
  } catch {
    problems.push("address: not a valid URL");
  }
  const config = files[CONFIG_FILE];
  if (config !== undefined) {
    problems.push(...parseConfigText(config).problems.map((p) => `${CONFIG_FILE}: ${p}`));
  }
  const flags = files[`flags/${answers.project}.yaml`];
  if (flags !== undefined) {
    problems.push(...parseFlagsText(flags).problems.map((p) => `flags: ${p}`));
  }
  return problems.length > 0 ? { problems } : { answers, problems };
}

/** Writes the files under `root`. Refuses, and writes nothing, when any of them exists. */
export function writeInstance(root: string, files: Record<string, string>): string[] {
  const names = Object.keys(files).sort();
  const existing = names.filter((n) => existsSync(join(root, n)));
  if (existing.length > 0) {
    throw new CompileError(existing.map((n) => `${n}: already exists; init never overwrites files`));
  }
  for (const name of names) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, files[name] as string, { flag: "wx" });
  }
  return names;
}
