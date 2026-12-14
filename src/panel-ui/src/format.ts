import { t } from "./i18n/index.js";
/** "1 flag" or "3 flags" in the current language. */
export function flagsCount(count: number): string {
  return t(count === 1 ? "flags.one" : "flags.other", { count });
}
/** "1 key" or "3 keys" in the current language. */
export function keysCount(count: number): string {
  return t(count === 1 ? "keys.one" : "keys.other", { count });
}
