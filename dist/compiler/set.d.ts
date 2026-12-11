import { type SetOptions } from "../flags/edit.js";
export type { SetOptions };
/**
 * Changes `enabled` and/or `rollout` for one flag and environment, keeping comments
 * and formatting (YAML Document API), and re-validates the result.
 */
export declare function setFlag(text: string, opts: SetOptions): string;
