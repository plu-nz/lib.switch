import type { Snapshot } from "../contract.js";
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
    /** Stops `serve` (SIGINT and SIGTERM in the bin); without it `serve` runs until the process ends. */
    signal?: AbortSignal;
    /** The clock `switch check` uses for expiry warnings (UTC date). Default: the system clock. */
    now?: () => Date;
}
/** Files of the snapshot branch: the snapshot, the instance data when known, and one rules document per project and environment. */
export declare function branchLayout(snapshot: Snapshot, instance: string | undefined): Record<string, string>;
/** Runs the CLI and returns the exit code: 0 ok, 1 failure, 2 usage error. */
export declare function run(argv: readonly string[], io: CliIo): Promise<number>;
