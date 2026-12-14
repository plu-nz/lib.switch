/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import {
  CONFIG_FILE,
  ENVIRONMENT_RE,
  FLAG_RE,
  INSTANCE_PATH,
  PROJECT_RE,
  VARIANT_RE,
  SECRET_GITHUB_CLIENT_ID,
  SECRET_GITHUB_CLIENT_SECRET,
  SECRET_SESSION_KEY,
} from "../contract.js";
import {
  CompileError,
  checkFiles,
  compileFiles,
  isRevision,
  resolveRevision,
  serializeSnapshot,
  type SourceFile,
} from "./compile.js";
import { buildRules, serializeRules } from "../rules.js";
import type { Snapshot } from "../contract.js";
import { configValue, crossCheckConfig, isConfigKey, CONFIG_KEYS, parseConfigText } from "./config.js";
import { packageVersion, resolveAnswers, writeInstance, INIT_DEFAULTS, type RawAnswers } from "./init.js";
import { githubAppNextSteps, githubAppUrl } from "./github-app.js";
import { buildInstance, serializeInstance } from "./instance.js";
import { provision, type Fetch } from "./provision.js";
import { renderInstance } from "./templates.js";
import { TOGGLE_WORKFLOW_PATH } from "../flags/toggle-workflow.js";
import { inspectToggle, writeToggle } from "./toggle.js";
import { setFlag } from "./set.js";
import { lifecycleReport, todayUtc } from "../flags/lifecycle.js";
import { createSwitchNodeServer, fetchBranchFile, githubAuthFromEnv, type SnapshotSource } from "../runtimes/node/index.js";
import { generateServerToken, generateToken } from "./token.js";

export interface CliIo {
  stdout(text: string): void;
  stderr(text: string): void;
  env: Record<string, string | undefined>;
  cwd: string;
  /** Asks one question and returns the answer; absent when there is no terminal. */
  prompt?: (question: string, fallback?: string) => Promise<string>;
  /** Like `prompt`, but the answer is not echoed. Absent when there is no terminal. */
  promptSecret?: (question: string) => Promise<string>;
  /** Cloudflare API transport for `provision`; defaults to the global fetch. */
  fetch?: Fetch;
  /** Runs an external command (the GitHub CLI); `input` goes to its stdin. */
  exec?: (command: string, args: string[], input?: string) => { status: number | null; stdout: string };
  /** Stops `serve` (SIGINT and SIGTERM in the bin); without it `serve` runs until the process ends. */
  signal?: AbortSignal;
  /** The clock `switch check` uses for expiry warnings (UTC date). Default: the system clock. */
  now?: () => Date;
}

const USAGE = `Usage:
  switch check <dir> [--config <file>]
  switch compile <dir> --out <file> [--revision <sha>] [--config <file>] [--branch-dir <dir>]
  switch config get <key> [--config <file>]
  switch init <dir> [--repository <owner/name>] [--address <https-origin>] [--worker-name <name>]
              [--project <name>] [--environments <a,b>] [--owner <@user>] [--account-id-var <NAME>]
              [--runtime cloudflare|node|none]
  switch provision [<dir>] [--account-id <id>] [--rotate <project/env>[,...]] [--github | --no-github]
                   [--panel [--client-id <id>] [--rotate-panel]]
                   [--server <project/env>[,...]] [--rotate-server <project/env>[,...]]
  switch github-app (--org <org> | --user) [--backend] [--address <https-origin>] [--name <name>] [--config <file>]
  switch token <project> <env> [--server]
  switch serve (--snapshot <file> | --github <owner/name> [--branch <name>]) [--port <n>] [--host <addr>]
               [--poll <seconds>] [--panel [--instance <file>]]
  switch workflows toggle [<root>] [--write | --check]
  switch set <dir> --project <p> --env <e> --flag <f> [--enabled true|false]
             [--rollout N | --serve <variant> | --split <variant>:<weight>,...]
`;

class UsageError extends Error {}

interface Parsed {
  positional: string[];
  options: Map<string, string>;
}

function parseArgs(
  args: readonly string[],
  allowed: readonly string[],
  booleans: readonly string[] = [],
): Parsed {
  const positional: string[] = [];
  const options = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg.startsWith("--")) {
      const name = arg.slice(2);
      if (booleans.includes(name)) {
        if (options.has(name)) throw new UsageError(`${arg} given twice`);
        options.set(name, "true");
        continue;
      }
      if (!allowed.includes(name)) throw new UsageError(`unknown option ${arg}`);
      const value = args[++i];
      if (value === undefined) throw new UsageError(`${arg} needs a value`);
      if (options.has(name)) throw new UsageError(`${arg} given twice`);
      options.set(name, value);
    } else {
      positional.push(arg);
    }
  }
  return { positional, options };
}

function need(parsed: Parsed, name: string): string {
  const value = parsed.options.get(name);
  if (value === undefined) throw new UsageError(`--${name} is required`);
  return value;
}

function exactPositional(parsed: Parsed, count: number): string[] {
  if (parsed.positional.length !== count) {
    throw new UsageError(`expected ${count} argument${count === 1 ? "" : "s"}`);
  }
  return parsed.positional;
}

/** Files of the snapshot branch: the snapshot, the instance data when known, and one rules document per project and environment. */
export function branchLayout(snapshot: Snapshot, instance: string | undefined): Record<string, string> {
  const files: Record<string, string> = { "snapshot.json": serializeSnapshot(snapshot) + "\n" };
  if (instance !== undefined) files["instance.json"] = instance;
  for (const [project, p] of Object.entries(snapshot.projects)) {
    for (const environment of Object.keys(p.environments)) {
      files[`${project}/${environment}.json`] = serializeRules(buildRules(snapshot, project, environment)) + "\n";
    }
  }
  return files;
}

function readDir(dir: string): SourceFile[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const yml = entries.filter((e) => e.isFile() && e.name.endsWith(".yml"));
  if (yml.length > 0) {
    throw new CompileError(
      yml.map((e) => `${e.name}: unsupported extension; rename it to ${e.name.slice(0, -4)}.yaml`),
    );
  }
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(".yaml"))
    .map((e) => ({ name: e.name, text: readFileSync(join(dir, e.name), "utf8") }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

function gitHead(cwd: string): string | undefined {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return undefined;
  }
}

/** Runs the CLI and returns the exit code: 0 ok, 1 failure, 2 usage error. */
export async function run(argv: readonly string[], io: CliIo): Promise<number> {
  const [command, ...rest] = argv;
  try {
    if (command !== undefined && (command === "-h" || rest.includes("--help") || rest.includes("-h"))) {
      io.stdout(USAGE);
      return 0;
    }
    switch (command) {
      case "check": {
        const parsed = parseArgs(rest, ["config"]);
        const [dir] = exactPositional(parsed, 1) as [string];
        const root = resolve(io.cwd, dir);
        const configFlag = parsed.options.get("config");
        // Default: switch.config.yaml in the parent of <dir>, checked only when it exists.
        const configPath =
          configFlag === undefined ? join(dirname(root), CONFIG_FILE) : resolve(io.cwd, configFlag);
        const checkConfig = configFlag !== undefined || existsSync(configPath);
        const { data, problems } = checkFiles(readDir(root));
        if (checkConfig) {
          const config = parseConfigText(readFileSync(configPath, "utf8"));
          problems.push(...config.problems.map((p) => `${CONFIG_FILE}: ${p}`));
          if (config.data && problems.length === 0) {
            problems.push(...crossCheckConfig(config.data, data).map((p) => `${CONFIG_FILE}: ${p}`));
          }
        }
        if (problems.length > 0) throw new CompileError(problems);
        if (checkConfig) {
          // A stale generated toggle workflow is a warning, never a failure: it must not block a deploy.
          try {
            const toggle = inspectToggle(dirname(root), readDir(root), packageVersion());
            if (toggle.status === "stale") {
              io.stderr(`warning: ${TOGGLE_WORKFLOW_PATH} is out of date; run "switch workflows toggle --write"\n`);
            }
          } catch {
            // Problems were reported above; nothing to add here.
          }
        }
        const tail = checkConfig ? `; ${CONFIG_FILE} ok` : "";
        io.stdout(`ok: ${data.length} project${data.length === 1 ? "" : "s"} (${data.map((d) => d.project).join(", ")})${tail}\n`);
        // Lifecycle findings are warnings, never failures: they must not block a deploy.
        const today = todayUtc(io.now?.() ?? new Date());
        for (const file of data) {
          const report = lifecycleReport(file, today);
          for (const e of report.expired) {
            io.stderr(`warning: ${file.project}/${e.flag} expired on ${e.expires}; remove the flag or move its expiry date\n`);
          }
          for (const flag of report.readyToRemove) {
            io.stderr(`warning: ${file.project}/${flag} is ready to remove: every environment is fully on\n`);
          }
          for (const name of report.unusedSegments) {
            io.stderr(`warning: ${file.project}: segment "${name}" is not referenced by any allow or deny\n`);
          }
          if (report.unclassified > 0) {
            io.stderr(`warning: ${file.project}: ${report.unclassified} flag${report.unclassified === 1 ? " has" : "s have"} no lifetime; set lifetime: temporary or permanent\n`);
          }
        }
        return 0;
      }
      case "compile": {
        const parsed = parseArgs(rest, ["out", "revision", "config", "branch-dir"]);
        const [dir] = exactPositional(parsed, 1) as [string];
        const out = resolve(io.cwd, need(parsed, "out"));
        const revisionFlag = parsed.options.get("revision");
        if (revisionFlag !== undefined && !isRevision(revisionFlag)) {
          throw new UsageError(`--revision must be a 40-character lowercase hex commit or "local"`);
        }
        const root = resolve(io.cwd, dir);
        const revision = resolveRevision({
          flag: revisionFlag,
          githubSha: io.env["GITHUB_SHA"],
          git: () => gitHead(root),
        });
        const files = readDir(root);
        const snapshot = compileFiles(files, revision);
        // instance.json (panel data) is written next to --out when switch.config.yaml is found: --config,
        // else the parent of <dir>. An explicit --config that is missing is an error; an invalid config fails.
        const configFlag = parsed.options.get("config");
        const configPath =
          configFlag === undefined ? join(dirname(root), CONFIG_FILE) : resolve(io.cwd, configFlag);
        let instance: string | undefined;
        if (configFlag !== undefined || existsSync(configPath)) {
          const config = parseConfigText(readFileSync(configPath, "utf8"));
          const problems = config.problems.map((p) => `${CONFIG_FILE}: ${p}`);
          if (config.data && problems.length === 0) {
            problems.push(
              ...crossCheckConfig(config.data, checkFiles(files).data).map((p) => `${CONFIG_FILE}: ${p}`),
            );
          }
          if (problems.length > 0 || !config.data) throw new CompileError(problems);
          instance = serializeInstance(buildInstance(config.data)) + "\n";
        }
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, serializeSnapshot(snapshot) + "\n");
        let tail = "";
        if (instance !== undefined) {
          const instancePath = join(dirname(out), basename(INSTANCE_PATH));
          writeFileSync(instancePath, instance);
          tail = `; wrote ${instancePath}`;
        }
        // Branch layout for `snapshot_branch`: snapshot.json, instance.json, and one rules document
        // per project and environment, at <dir>/<project>/<env>.json. The directory is created, never emptied.
        const branchDir = parsed.options.get("branch-dir");
        if (branchDir !== undefined) {
          const base = resolve(io.cwd, branchDir);
          for (const [name, text] of Object.entries(branchLayout(snapshot, instance))) {
            mkdirSync(dirname(join(base, name)), { recursive: true });
            writeFileSync(join(base, name), text);
          }
          tail += `; wrote branch layout to ${base}`;
        }
        io.stdout(`wrote ${out} (revision ${revision})${tail}\n`);
        return 0;
      }
      case "config": {
        const parsed = parseArgs(rest, ["config"]);
        const [action, key] = exactPositional(parsed, 2) as [string, string];
        if (action !== "get") throw new UsageError(`unknown config command "${action}"; use "get"`);
        if (!isConfigKey(key)) throw new UsageError(`unknown key "${key}"; one of ${CONFIG_KEYS.join(", ")}`);
        const file = resolve(io.cwd, parsed.options.get("config") ?? CONFIG_FILE);
        const config = parseConfigText(readFileSync(file, "utf8"));
        if (!config.data) throw new CompileError(config.problems.map((p) => `${CONFIG_FILE}: ${p}`));
        const value = configValue(config.data, key);
        if (value === undefined) throw new CompileError([`${CONFIG_FILE}: ${key} is not set`]);
        io.stdout(`${value}\n`);
        return 0;
      }
      case "init": {
        const parsed = parseArgs(rest, [
          "repository",
          "address",
          "worker-name",
          "project",
          "environments",
          "owner",
          "account-id-var",
          "runtime",
        ]);
        const [dir] = exactPositional(parsed, 1) as [string];
        const o = parsed.options;
        const raw: RawAnswers = {
          repository: o.get("repository"),
          address: o.get("address"),
          workerName: o.get("worker-name"),
          accountIdVar: o.get("account-id-var"),
          project: o.get("project"),
          environments: o.get("environments"),
          owner: o.get("owner"),
          runtime: o.get("runtime"),
        };
        const ask = async (key: keyof RawAnswers, question: string, fallback?: string): Promise<void> => {
          if (raw[key] !== undefined || io.prompt === undefined) return;
          const answer = (await io.prompt(question, fallback)).trim();
          raw[key] = answer === "" ? fallback : answer;
        };
        await ask("repository", "Instance repository (owner/name)");
        await ask("address", "Public address (https://host)");
        await ask("workerName", "Worker name", INIT_DEFAULTS.workerName);
        await ask("project", "First project", INIT_DEFAULTS.project);
        await ask("environments", "Environments (comma separated)", INIT_DEFAULTS.environments);
        await ask("owner", "CODEOWNERS owner (@user or @org/team)");
        const { answers, problems } = resolveAnswers(raw);
        if (!answers) {
          const missing = [
            raw.repository === undefined ? "--repository" : "",
            raw.address === undefined ? "--address" : "",
          ].filter(Boolean);
          throw new CompileError([
            ...problems,
            ...(missing.length > 0 ? [`${missing.join(" and ")} required without a terminal`] : []),
          ]);
        }
        const root = resolve(io.cwd, dir);
        const written = writeInstance(root, renderInstance(answers, packageVersion()));
        io.stdout(`wrote ${written.length} files to ${root}\nNext: pnpm install, commit pnpm-lock.yaml, then see README.md.\n`);
        return 0;
      }
      case "workflows": {
        const parsed = parseArgs(rest, [], ["write", "check"]);
        const [what, rootArg] = parsed.positional;
        if (what !== "toggle" || parsed.positional.length > 2) throw new UsageError('expected "workflows toggle [<root>]"');
        const write = parsed.options.has("write");
        const check = parsed.options.has("check");
        if (write && check) throw new UsageError("--write and --check exclude each other");
        const root = resolve(io.cwd, rootArg ?? ".");
        const toggle = inspectToggle(root, readDir(join(root, "flags")), packageVersion());
        if (toggle.status === "custom") {
          io.stderr(`${TOGGLE_WORKFLOW_PATH}: customized (no generated marker), left unchanged\n`);
          return 0;
        }
        if (check) {
          if (toggle.status === "current") {
            io.stdout(`${TOGGLE_WORKFLOW_PATH} is up to date\n`);
            return 0;
          }
          io.stderr(`${TOGGLE_WORKFLOW_PATH} is ${toggle.status === "missing" ? "missing" : "out of date"}; run "switch workflows toggle --write"\n`);
          return 1;
        }
        if (write) {
          if (toggle.status === "current") {
            io.stdout(`${TOGGLE_WORKFLOW_PATH} is already up to date\n`);
          } else {
            writeToggle(toggle);
            io.stdout(`wrote ${toggle.path}\n`);
          }
          return 0;
        }
        io.stdout(toggle.text);
        return 0;
      }
      case "github-app": {
        const parsed = parseArgs(rest, ["org", "address", "name", "config"], ["user", "backend"]);
        if (parsed.positional.length > 0) throw new UsageError("expected no arguments");
        const org = parsed.options.get("org");
        const user = parsed.options.has("user");
        if (org === undefined && !user) throw new UsageError("give --org <org> or --user");
        if (org !== undefined && user) throw new UsageError("--org and --user exclude each other");
        // The address defaults from switch.config.yaml (--config, else the current directory).
        const configFlag = parsed.options.get("config");
        const configPath = resolve(io.cwd, configFlag ?? CONFIG_FILE);
        let address = parsed.options.get("address");
        let repository: string | undefined;
        if (existsSync(configPath)) {
          const config = parseConfigText(readFileSync(configPath, "utf8"));
          if (config.data) {
            address ??= config.data.address;
            repository = config.data.repository;
          } else if (address === undefined) {
            throw new CompileError(config.problems.map((p) => `${CONFIG_FILE}: ${p}`));
          }
        } else if (configFlag !== undefined) {
          throw new CompileError([`${configFlag}: not found`]);
        }
        if (address === undefined) throw new UsageError(`--address is required when there is no ${CONFIG_FILE}`);
        const backend = parsed.options.has("backend");
        const { url } = githubAppUrl({ org, address, name: parsed.options.get("name"), backend });
        io.stdout(`${url}\n\n${githubAppNextSteps(repository, backend)}`);
        return 0;
      }
      case "provision": {
        const parsed = parseArgs(
          rest,
          ["account-id", "rotate", "client-id", "server", "rotate-server"],
          ["github", "no-github", "panel", "rotate-panel"],
        );
        if (!parsed.options.has("panel")) {
          for (const o of ["client-id", "rotate-panel"]) {
            if (parsed.options.has(o)) throw new UsageError(`--${o} needs --panel`);
          }
        }
        if (parsed.positional.length > 1) throw new UsageError("expected at most 1 argument");
        if (parsed.options.has("github") && parsed.options.has("no-github")) {
          throw new UsageError("--github and --no-github exclude each other");
        }
        const root = resolve(io.cwd, parsed.positional[0] ?? ".");
        const apiToken = io.env["CLOUDFLARE_API_TOKEN"];
        if (!apiToken) throw new UsageError("CLOUDFLARE_API_TOKEN must hold a token for this run");
        const accountId = parsed.options.get("account-id") ?? io.env["CLOUDFLARE_ACCOUNT_ID"];
        if (!accountId) throw new UsageError("--account-id or CLOUDFLARE_ACCOUNT_ID is required");
        const rotate = (parsed.options.get("rotate") ?? "").split(",").filter((r) => r !== "");
        const config = parseConfigText(readFileSync(join(root, CONFIG_FILE), "utf8"));
        const { data: flags, problems } = checkFiles(readDir(join(root, "flags")));
        if (!config.data) problems.push(...config.problems.map((p) => `${CONFIG_FILE}: ${p}`));
        else if (problems.length === 0) {
          problems.push(...crossCheckConfig(config.data, flags).map((p) => `${CONFIG_FILE}: ${p}`));
        }
        if (problems.length > 0 || !config.data) throw new CompileError(problems);
        const cfg = config.data;
        const cloudflare = cfg.cloudflare;
        if (cfg.runtime !== "cloudflare" || !cloudflare) {
          throw new CompileError([`${CONFIG_FILE}: runtime is "${cfg.runtime}"; provision sets Cloudflare Worker secrets and applies to "cloudflare" only`]);
        }
        const pairs = flags.flatMap((f) => f.environments.map((environment) => ({ project: f.project, environment })));
        for (const r of rotate) {
          if (!pairs.some((p) => `${p.project}/${p.environment}` === r)) {
            throw new UsageError(`--rotate ${r}: not a project/environment of this instance`);
          }
        }
        const pairOf = (flag: string, r: string): { project: string; environment: string } => {
          const found = pairs.find((p) => `${p.project}/${p.environment}` === r);
          if (!found) throw new UsageError(`--${flag} ${r}: not a project/environment of this instance`);
          return found;
        };
        const listOf = (flag: string): string[] => (parsed.options.get(flag) ?? "").split(",").filter((r) => r !== "");
        const serverPairs = listOf("server").map((r) => pairOf("server", r));
        const rotateServer = listOf("rotate-server");
        for (const r of rotateServer) pairOf("rotate-server", r);
        const doFetch: Fetch = io.fetch ?? ((url, init) => globalThis.fetch(url, init));
        // GitHub App values for --panel: flag or environment, else a prompt (the secret is never echoed,
        // never a flag, never written anywhere). Asked only when a secret must be written.
        const panel = parsed.options.has("panel")
          ? {
              rotate: parsed.options.has("rotate-panel"),
              clientId: async (): Promise<string> => {
                const value =
                  parsed.options.get("client-id") ??
                  io.env[SECRET_GITHUB_CLIENT_ID] ??
                  (io.prompt ? await io.prompt("GitHub App Client ID") : undefined);
                if (!value?.trim()) {
                  throw new UsageError(`--client-id, ${SECRET_GITHUB_CLIENT_ID}, or a terminal is required for the GitHub App Client ID`);
                }
                return value;
              },
              clientSecret: async (): Promise<string> => {
                const value =
                  io.env[SECRET_GITHUB_CLIENT_SECRET] ??
                  (io.promptSecret ? await io.promptSecret("GitHub App client secret (not shown)") : undefined);
                if (!value?.trim()) {
                  throw new UsageError(`${SECRET_GITHUB_CLIENT_SECRET} or a terminal is required for the GitHub App client secret`);
                }
                return value;
              },
            }
          : undefined;
        const result = await provision({
          apiToken,
          accountId,
          workerName: cloudflare.worker_name,
          address: cfg.address,
          pairs,
          rotate,
          serverPairs,
          rotateServer,
          ...(panel ? { panel } : {}),
          fetch: doFetch,
        });
        io.stdout(`zone ${result.zone ?? "?"} found in account ${accountId}\n`);
        // GitHub: the deploy workflow needs a secret and a variable.
        const secretCmd = `gh secret set CLOUDFLARE_API_TOKEN --repo ${cfg.repository}`;
        const varCmd = `gh variable set ${cloudflare.account_id_var} --repo ${cfg.repository} --body ${accountId}`;
        const exec = io.exec;
        const ghReady = exec !== undefined && exec("gh", ["auth", "status"]).status === 0;
        let setGithub = false;
        if (parsed.options.has("github")) {
          if (!ghReady || exec === undefined) throw new CompileError(["--github needs the GitHub CLI (gh) installed and authenticated"]);
          setGithub = true;
        } else if (!parsed.options.has("no-github") && ghReady && io.prompt) {
          setGithub = /^y(es)?$/i.test((await io.prompt(`Set the GitHub secret and variable on ${cfg.repository} with gh? [y/N]`, "n")).trim());
        }
        if (setGithub && exec) {
          const a = exec("gh", ["secret", "set", "CLOUDFLARE_API_TOKEN", "--repo", cfg.repository], apiToken);
          const b = exec("gh", ["variable", "set", cloudflare.account_id_var, "--repo", cfg.repository, "--body", accountId]);
          if (a.status !== 0 || b.status !== 0) throw new CompileError(["gh could not set the secret or variable"]);
          io.stdout(`set secret CLOUDFLARE_API_TOKEN and variable ${cloudflare.account_id_var} on ${cfg.repository}\n`);
          io.stdout("note: the secret holds the token used for this run; use a token that may deploy the Worker and its custom domain\n");
        } else if (!parsed.options.has("no-github")) {
          io.stdout(
            `GitHub setup for the deploy workflow (the secret needs a token that may deploy the Worker and its custom domain; see docs/adopting.md):\n  ${secretCmd}\n  ${varCmd}\n`,
          );
        }
        if (result.workerMissing) {
          io.stderr(
            `error: Worker "${cloudflare.worker_name}" does not exist yet, so no secret was set.\nPush to main so the deploy workflow creates it (it needs the GitHub secret and variable; see docs/adopting.md), then run \`switch provision\` again.\n`,
          );
          return 1;
        }
        for (const name of result.skipped) io.stdout(`exists, skipped: ${name}\n`);
        if (result.panel) {
          for (const name of result.panel.skipped) io.stdout(`exists, skipped: ${name}\n`);
          for (const name of result.panel.created) io.stdout(`set panel secret ${name}\n`);
          if (result.panel.created.includes(SECRET_SESSION_KEY) && parsed.options.has("rotate-panel")) {
            io.stdout("The session key was replaced: everyone is signed out of the panel.\n");
          }
          if (result.panel.created.length === 0) io.stdout("Panel: every secret exists. Use --rotate-panel to replace them (signs everyone out).\n");
        }
        if (result.created.length > 0) {
          io.stdout("Tokens (shown once; store them now, only their hashes are kept):\n");
          for (const t of result.created) {
            io.stdout(`  ${t.project}/${t.environment}  ${t.secretName}  ${t.token}${t.kind === "server" ? "  (server token, for /v1/rules)" : ""}\n`);
          }
        } else {
          io.stdout("Nothing to do: every token secret exists. Use --rotate <project>/<env> to replace one.\n");
        }
        return 0;
      }
      case "token": {
        const parsedToken = parseArgs(rest, [], ["server"]);
        const [project, env] = exactPositional(parsedToken, 2) as [string, string];
        if (!PROJECT_RE.test(project)) throw new UsageError(`invalid project "${project}"`);
        if (!ENVIRONMENT_RE.test(env) || env === "description") {
          throw new UsageError(`invalid environment "${env}"`);
        }
        const t = await (parsedToken.options.has("server") ? generateServerToken : generateToken)(project, env);
        io.stdout(`token:  ${t.token}\nhash:   ${t.hash}\nsecret: ${t.secretName}\n`);
        return 0;
      }
      case "serve": {
        const parsed = parseArgs(
          rest,
          ["snapshot", "github", "branch", "port", "host", "poll", "instance"],
          ["panel"],
        );
        if (parsed.positional.length > 0) throw new UsageError("expected no arguments");
        const file = parsed.options.get("snapshot") ?? io.env["SWITCH_SNAPSHOT_FILE"];
        const repository = parsed.options.get("github") ?? io.env["SWITCH_GITHUB_REPOSITORY"];
        if ((file === undefined) === (repository === undefined)) {
          throw new UsageError("give exactly one of --snapshot <file> or --github <owner/name>");
        }
        if (parsed.options.has("branch") && repository === undefined) throw new UsageError("--branch needs --github");
        const number = (name: string, text: string | undefined, fallback: number, min: number, max: number): number => {
          if (text === undefined) return fallback;
          const n = Number(text);
          if (!/^\d+$/.test(text) || n < min || n > max) throw new UsageError(`--${name} must be an integer from ${min} to ${max}`);
          return n;
        };
        const port = number("port", parsed.options.get("port") ?? io.env["SWITCH_PORT"] ?? io.env["PORT"], 8787, 0, 65535);
        const poll = number("poll", parsed.options.get("poll") ?? io.env["SWITCH_POLL_SECONDS"], 30, 0, 86_400);
        const hostname = parsed.options.get("host") ?? io.env["SWITCH_HOST"] ?? "127.0.0.1";
        const branch = parsed.options.get("branch") ?? io.env["SWITCH_SNAPSHOT_BRANCH"] ?? "switch-snapshot";
        const auth = githubAuthFromEnv(io.env);
        const source: SnapshotSource =
          file !== undefined
            ? { file: resolve(io.cwd, file) }
            : {
                github: {
                  repository: repository as string,
                  branch,
                  ...auth,
                  ...(io.fetch ? { fetch: io.fetch as never } : {}),
                },
              };
        let panel: { instance: unknown } | undefined;
        if (parsed.options.has("panel")) {
          const instanceFlag = parsed.options.get("instance");
          let text: string | undefined;
          if (instanceFlag !== undefined) text = readFileSync(resolve(io.cwd, instanceFlag), "utf8");
          else if (file !== undefined) text = readFileSync(join(dirname(resolve(io.cwd, file)), "instance.json"), "utf8");
          else {
            const r = await fetchBranchFile({
              repository: repository as string,
              branch,
              path: "instance.json",
              ...auth,
              fetch: io.fetch as never,
            });
            text = r.status === "changed" ? r.text : undefined;
          }
          if (text === undefined) throw new CompileError(["instance.json: not found"]);
          panel = { instance: JSON.parse(text) };
        } else if (parsed.options.has("instance")) {
          throw new UsageError("--instance needs --panel");
        }
        const server = await createSwitchNodeServer({
          source,
          env: io.env,
          port,
          hostname,
          pollIntervalMs: poll * 1000,
          ...(panel ? { panel } : {}),
        });
        const address = await server.listen();
        io.stderr(`switch: serving revision ${server.revision()} on http://${address.hostname}:${address.port}${panel ? " (panel on)" : ""}\n`);
        await new Promise<void>((done) => {
          if (io.signal?.aborted) done();
          else io.signal?.addEventListener("abort", () => done(), { once: true });
        });
        await server.close();
        return 0;
      }
      case "set": {
        const parsed = parseArgs(rest, ["project", "env", "flag", "enabled", "rollout", "serve", "split"]);
        const [dir] = exactPositional(parsed, 1) as [string];
        const project = need(parsed, "project");
        const envName = need(parsed, "env");
        const flagName = need(parsed, "flag");
        if (!PROJECT_RE.test(project)) throw new UsageError(`invalid project "${project}"`);
        if (!ENVIRONMENT_RE.test(envName) || envName === "description") throw new UsageError(`invalid environment "${envName}"`);
        if (!FLAG_RE.test(flagName)) throw new UsageError(`invalid flag "${flagName}"`);
        const enabledText = parsed.options.get("enabled");
        const rolloutText = parsed.options.get("rollout");
        if (enabledText !== undefined && enabledText !== "true" && enabledText !== "false") {
          throw new UsageError("--enabled must be true or false");
        }
        if (rolloutText !== undefined && !/^\d{1,3}$/.test(rolloutText)) {
          throw new UsageError("--rollout must be an integer from 0 to 100");
        }
        const serveText = parsed.options.get("serve");
        const splitText = parsed.options.get("split");
        if (serveText !== undefined && !VARIANT_RE.test(serveText)) throw new UsageError(`invalid variant "${serveText}"`);
        let split: Record<string, number> | undefined;
        if (splitText !== undefined) {
          split = {};
          for (const part of splitText.split(",")) {
            const [variant, weight, ...extra] = part.split(":");
            if (variant === undefined || weight === undefined || extra.length > 0 || !VARIANT_RE.test(variant) || !/^\d{1,3}$/.test(weight) || Object.hasOwn(split, variant)) {
              throw new UsageError("--split must be <variant>:<weight>,... with integer weights");
            }
            split[variant] = Number(weight);
          }
        }
        const name = `${project}.yaml`;
        const path = join(resolve(io.cwd, dir), name);
        const next = setFlag(readFileSync(path, "utf8"), {
          name,
          project,
          env: envName,
          flag: flagName,
          enabled: enabledText === undefined ? undefined : enabledText === "true",
          rollout: rolloutText === undefined ? undefined : Number(rolloutText),
          serve: serveText,
          split,
        });
        writeFileSync(path, next);
        io.stdout(`updated ${path}\n`);
        return 0;
      }
      case undefined:
      case "help":
      case "--help":
      case "-h":
        io.stdout(USAGE);
        return command === undefined ? 2 : 0;
      default:
        throw new UsageError(`unknown command "${command}"`);
    }
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`error: ${error.message}\n${USAGE}`);
      return 2;
    }
    if (error instanceof CompileError) {
      io.stderr(error.problems.map((p) => `error: ${p}`).join("\n") + "\n");
      return 1;
    }
    io.stderr(`error: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}
