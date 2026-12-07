export interface CliIo {
    stdout(text: string): void;
    stderr(text: string): void;
    env: Record<string, string | undefined>;
    cwd: string;
}
/** Runs the CLI and returns the exit code: 0 ok, 1 failure, 2 usage error. */
export declare function run(argv: readonly string[], io: CliIo): Promise<number>;
