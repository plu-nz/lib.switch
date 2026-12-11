import { type Fetch } from "./provision.js";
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
    exec?: (command: string, args: string[], input?: string) => {
        status: number | null;
        stdout: string;
    };
}
/** Runs the CLI and returns the exit code: 0 ok, 1 failure, 2 usage error. */
export declare function run(argv: readonly string[], io: CliIo): Promise<number>;
