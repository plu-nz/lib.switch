import { createSignal } from "solid-js";
import { en, type Catalog } from "./en.js";
import { es } from "./es.js";
import { pt } from "./pt.js";
export type Locale = "en" | "pt" | "es";
export const LOCALES: readonly Locale[] = ["en", "pt", "es"];
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", pt: "Português", es: "Español" };
export const catalogs: Record<Locale, Catalog> = { en, pt, es };
export const LOCALE_COOKIE = "plunz_locale";
export const LOCALE_STORAGE_KEY = "plunz_switch_locale";
/** Maps a language tag such as "pt-BR" to a supported locale. */
export function matchLocale(tag: string | null | undefined): Locale | undefined {
  const base = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return LOCALES.find((l) => l === base);
}
export interface LocaleSources {
  /** Explicit choice from the selector (localStorage). */
  stored?: string | null | undefined;
  /** Value of the `plunz_locale` cookie. */
  cookie?: string | null | undefined;
  /** Device languages, most preferred first. */
  device?: readonly string[] | undefined;
}
/** Selector choice, then the `plunz_locale` cookie, then the first supported device language, then English. */
export function pickLocale(s: LocaleSources): Locale {
  return matchLocale(s.stored) ?? matchLocale(s.cookie) ?? s.device?.map(matchLocale).find(Boolean) ?? "en";
}
export function readCookie(header: string, name: string): string | undefined {
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq !== -1 && part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return undefined;
}
function safeGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
export function detectLocale(): Locale {
  return pickLocale({
    stored: safeGet(typeof localStorage === "undefined" ? undefined : localStorage, LOCALE_STORAGE_KEY),
    cookie: typeof document === "undefined" ? undefined : readCookie(document.cookie, LOCALE_COOKIE),
    device: typeof navigator === "undefined" ? undefined : (navigator.languages?.length ? navigator.languages : [navigator.language]),
  });
}
const [locale, setLocaleSignal] = createSignal<Locale>(detectLocale());
export { locale };
export function setLocale(next: Locale): void {
  setLocaleSignal(next);
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Storage may be unavailable; the choice then lasts for the page only.
  }
  if (typeof document !== "undefined") document.documentElement.lang = next;
}
/** Fills `{name}` placeholders. */
export function format(template: string, params?: Record<string, string | number>): string {
  return params ? template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : template;
}
/** Translates a key in the current locale; reading it inside JSX makes the text follow the selector. */
export function t(key: keyof Catalog, params?: Record<string, string | number>): string {
  return format(catalogs[locale()][key], params);
}
export type { Catalog };
