import { type InstanceAnswers } from "./templates.js";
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
export declare const INIT_DEFAULTS: {
    readonly workerName: "switch";
    readonly accountIdVar: "CLOUDFLARE_ACCOUNT_ID";
    readonly project: "example";
    readonly environments: "dev,prod";
};
/** Version of this package: the engine release that an instance pins. */
export declare function packageVersion(): string;
/** Fills the defaults, validates every answer, and returns the answers or the problems. */
export declare function resolveAnswers(raw: RawAnswers): {
    answers?: InstanceAnswers;
    problems: string[];
};
/** Writes the files under `root`. Refuses, and writes nothing, when any of them exists. */
export declare function writeInstance(root: string, files: Record<string, string>): string[];
