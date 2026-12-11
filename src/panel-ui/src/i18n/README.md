# src/panel-ui/src/i18n
One catalog per language with the same keys (`en.ts` defines them; a test fails when `pt.ts` or `es.ts` differ).
- [en.ts](en.ts), [pt.ts](pt.ts), [es.ts](es.ts): the catalogs.
- [index.ts](index.ts): locale selection (selector, then `plunz_locale` cookie, then device language, then English), `t`, `setLocale`.
Parent: [../README.md](../README.md)
