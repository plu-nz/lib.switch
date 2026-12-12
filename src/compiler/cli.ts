/// <reference types="node" />
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { run } from "./run.js";

const stop = new AbortController();
for (const name of ["SIGINT", "SIGTERM"] as const) process.once(name, () => stop.abort());
const interactive = process.stdin.isTTY === true && process.stderr.isTTY === true;

process.exitCode = await run(process.argv.slice(2), {
  stdout: (text) => void process.stdout.write(text),
  stderr: (text) => void process.stderr.write(text),
  env: process.env,
  cwd: process.cwd(),
  signal: stop.signal,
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
  ...(interactive
    ? {
        promptSecret: (question: string) =>
          new Promise<string>((done, fail) => {
            const stdin = process.stdin;
            process.stderr.write(`${question}: `);
            let value = "";
            stdin.setRawMode(true);
            stdin.resume();
            stdin.setEncoding("utf8");
            const finish = (): void => {
              stdin.setRawMode(false);
              stdin.pause();
              stdin.off("data", onData);
              process.stderr.write("\n");
            };
            const onData = (chunk: string): void => {
              for (const ch of chunk) {
                if (ch === "\r" || ch === "\n" || ch === "\u0004") {
                  finish();
                  done(value);
                  return;
                }
                if (ch === "\u0003") {
                  finish();
                  fail(new Error("interrupted"));
                  return;
                }
                value = ch === "\u007f" || ch === "\b" ? value.slice(0, -1) : value + ch;
              }
            };
            stdin.on("data", onData);
          }),
      }
    : {}),
  exec: (command, args, input) => {
    const r = spawnSync(command, args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] });
    return { status: r.status, stdout: r.stdout ?? "" };
  },
});
