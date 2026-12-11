import { describe, expect, it } from "vitest";
import { catalogs, format, LOCALES, matchLocale, pickLocale, readCookie } from "../src/i18n/index.js";

describe("catalogs", () => {
  it("have the same keys in every language", () => {
    const keys = Object.keys(catalogs.en).sort();
    for (const locale of LOCALES) expect(Object.keys(catalogs[locale]).sort()).toEqual(keys);
  });
  it("keep the same placeholders in every language", () => {
    const names = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const locale of LOCALES) {
      for (const [key, text] of Object.entries(catalogs[locale])) {
        expect(names(text), `${locale}.${key}`).toEqual(names((catalogs.en as Record<string, string>)[key] as string));
        expect(text.trim(), `${locale}.${key}`).not.toBe("");
      }
    }
  });
});
describe("locale selection", () => {
  it("matches regional tags", () => {
    expect(matchLocale("pt-BR")).toBe("pt");
    expect(matchLocale("ES_mx")).toBe("es");
    expect(matchLocale("fr")).toBeUndefined();
  });
  it("prefers the selector, then the cookie, then the device, then English", () => {
    expect(pickLocale({ stored: "es", cookie: "pt", device: ["en"] })).toBe("es");
    expect(pickLocale({ stored: null, cookie: "pt", device: ["es"] })).toBe("pt");
    expect(pickLocale({ cookie: "xx", device: ["fr-FR", "pt-BR"] })).toBe("pt");
    expect(pickLocale({ device: ["fr"] })).toBe("en");
    expect(pickLocale({})).toBe("en");
  });
  it("reads a cookie by name", () => {
    expect(readCookie("a=1; plunz_locale=pt; b=2", "plunz_locale")).toBe("pt");
    expect(readCookie("a=1", "plunz_locale")).toBeUndefined();
  });
  it("fills placeholders", () => {
    expect(format("hi {name} {x}", { name: "A" })).toBe("hi A {x}");
  });
});
