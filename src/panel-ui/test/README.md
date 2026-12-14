# src/panel-ui/test
Vitest tests for the app (run by `pnpm test`; the component test uses happy-dom).
- [i18n.test.ts](i18n.test.ts): catalogs have the same keys and placeholders; locale priority.
- [api.test.ts](api.test.ts): headers, serialization of calls, errors.
- [store.test.ts](store.test.ts): conflict, branch protection fallback, deploy polling, sign-out.
- [app.test.tsx](app.test.tsx): rendering, read-only mode, signed-out view, search and chips, overflow menu, revision card, status stepper.
  The `multivariate flags` group covers the variant summary, serve/split/targets editing, creating string and number flags and read-only JSON.
- [filters.test.ts](filters.test.ts): search, chips, serious environments.
- [status.test.ts](status.test.ts): change status step to stepper mapping.
- [contrast.test.ts](contrast.test.ts): WCAG contrast of the `--sw-*` color tokens (resolved from the design system CSS, including `color-mix`) in the dark and light themes.
- [fixtures.ts](fixtures.ts): a fake API and sample state.
Parent: [../README.md](../README.md)
