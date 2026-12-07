export interface SetOptions {
    /** File name such as "stock.yaml", used for the project check and messages. */
    name: string;
    project: string;
    env: string;
    flag: string;
    enabled?: boolean | undefined;
    rollout?: number | undefined;
}
/**
 * Changes `enabled` and/or `rollout` for one flag and environment, keeping comments
 * and formatting (YAML Document API), and re-validates the result.
 */
export declare function setFlag(text: string, opts: SetOptions): string;
