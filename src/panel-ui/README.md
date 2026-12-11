# src/panel-ui
The panel single-page app: SolidJS 2 + TypeScript with the PLUNZ design system (`@plunz/storybook`). It is not shipped as source: `scripts/build-ui.mjs` bundles it with Vite and embeds the result as `src/server/panel/ui-assets.generated.ts`, the default assets of the panel. The CSP forbids inline scripts and styles, so styles live in classes in `src/styles.css`.
- [index.html](index.html): the page template.
- [icon.svg](icon.svg): favicon source.
- [icons/](icons/README.md): PNG icons for the web app manifest.
- [src/](src/README.md): the app.
- [test/](test/README.md): component and unit tests (happy-dom).
- [tsconfig.json](tsconfig.json): type checking for the app, run by `pnpm check`.
Parent: [../README.md](../README.md)
