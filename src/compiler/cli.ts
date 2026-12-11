/// <reference types="node" />
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { run } from "./run.js";

const interactive = process.stdin.isTTY === true && process.stderr.isTTY === true;

process.exitCode = await run(process.argv.slice(2), {
  stdout: (text) => void process.stdout.write(text),
  stderr: (text) => void process.stderr.write(text),
  env: process.env,
  cwd: process.cwd(),
  ...(interactive
    ? {
        prompt: async (question: string, fallback?: string) => {
          const rl = createInterface({ input: process.stdin, output: process.stderr });
          try {
            return await rl.question(fallback ? `${question} [${fallback}]: ` : `${question}: `);
          } finally {
            rl.close();
          }
        },
      }
    : {}),
  exec: (command, args, input) => {
    const r = spawnSync(command, args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] });
    return { status: r.status, stdout: r.stdout ?? "" };
  },
});
