import { setFlagWith, type SetOptions } from "../flags/edit.js";
import { checkFile } from "./compile.js";

export type { SetOptions };

/**
 * Changes `enabled` and/or `rollout` for one flag and environment, keeping comments
 * and formatting (YAML Document API), and re-validates the result.
 */
export function setFlag(text: string, opts: SetOptions): string {
  return setFlagWith(checkFile, text, opts);
}
