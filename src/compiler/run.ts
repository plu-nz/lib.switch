/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CONFIG_FILE, ENVIRONMENT_RE, FLAG_RE, PROJECT_RE } from "../contract.js";
import {
  CompileError,
  checkFiles,
  compileFiles,
  isRevision,
  resolveRevision,
  serializeSnapshot,
  type SourceFile,
} from "./compile.js";
import { parseConfigText } from "./config.js";
import { setFlag } from "./set.js";
import { generateToken } from "./token.js";

export interface CliIo {
  stdout(text: string): void;
  stderr(text: string): void;
  env: Record<string, string | undefined>;
  cwd: string;
}

const USAGE = `Usage:
  switch check <dir> [--config <file>]
  switch compile <dir> --out <file> [--revision <sha>]
  switch token <project> <env>
  switch set <dir> --project <p> --env <e> --flag <f> [--enabled true|false] [--rollout N]
`;

class UsageError extends Error {}

interface Parsed {
  positional: string[];
  options: Map<string, string>;
}

function parseArgs(args: readonly string[], allowed: readonly string[]): Parsed {
  const positional: string[] = [];
  const options = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg.startsWith("--")) {
      const name = arg.slice(2);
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
          problems.push(
            ...parseConfigText(readFileSync(configPath, "utf8")).problems.map(
              (p) => `${CONFIG_FILE}: ${p}`,
            ),
          );
        }
        if (problems.length > 0) throw new CompileError(problems);
        const tail = checkConfig ? `; ${CONFIG_FILE} ok` : "";
        io.stdout(`ok: ${data.length} project${data.length === 1 ? "" : "s"} (${data.map((d) => d.project).join(", ")})${tail}\n`);
        return 0;
      }
      case "compile": {
        const parsed = parseArgs(rest, ["out", "revision"]);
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
        const snapshot = compileFiles(readDir(root), revision);
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, serializeSnapshot(snapshot) + "\n");
        io.stdout(`wrote ${out} (revision ${revision})\n`);
        return 0;
      }
      case "token": {
        const [project, env] = exactPositional(parseArgs(rest, []), 2) as [string, string];
        if (!PROJECT_RE.test(project)) throw new UsageError(`invalid project "${project}"`);
        if (!ENVIRONMENT_RE.test(env) || env === "description") {
          throw new UsageError(`invalid environment "${env}"`);
        }
        const t = await generateToken(project, env);
        io.stdout(`token:  ${t.token}\nhash:   ${t.hash}\nsecret: ${t.secretName}\n`);
        return 0;
      }
      case "set": {
        const parsed = parseArgs(rest, ["project", "env", "flag", "enabled", "rollout"]);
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
        const name = `${project}.yaml`;
        const path = join(resolve(io.cwd, dir), name);
        const next = setFlag(readFileSync(path, "utf8"), {
          name,
          project,
          env: envName,
          flag: flagName,
          enabled: enabledText === undefined ? undefined : enabledText === "true",
          rollout: rolloutText === undefined ? undefined : Number(rolloutText),
        });
        writeFileSync(path, next);
        io.stdout(`updated ${path}\n`);
        return 0;
      }
      case undefined:
      case "help":
      case "--help":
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
