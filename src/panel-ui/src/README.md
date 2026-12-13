# src/panel-ui/src
- [main.tsx](main.tsx): entry point; creates the store and renders the app.
- [App.tsx](App.tsx): sticky header, sign-in view, the page grid (toolbar, project sections, side column), the dock (status card and mobile action bar), dialog host.
- [toolbar.tsx](toolbar.tsx): search, project select, filter chips, flag count (aria-live), New project and New flag buttons.
- [flags.tsx](flags.tsx): project sections, flag rows (grid table on large screens, cards on small), environment cells with rollout meter, on/off switch and allow/deny chips (the environment header marks serious environments; the change route is named in the confirmation dialog), and the overflow menu.
- [side.tsx](side.tsx): revision card (main sha, live sha from `/healthz`, reload) and the open pull requests.
- [status-card.tsx](status-card.tsx): fixed status card with the Commit, Deploy, Live stepper.
- [states.tsx](states.tsx): loading, load error, empty, no results, read-only, invalid files and error notices.
- [filters.ts](filters.ts): client-only search and chip filters, and the "serious" environment rule.
- [status.ts](status.ts): maps a change status step to the stepper and its tone.
- [format.ts](format.ts): small formatting helpers (flag counts).
- [dialog-types.ts](dialog-types.ts): the union of dialogs the app can open.
- [dialogs.tsx](dialogs.tsx): change, create flag, describe, delete (type the name), create project, and the pull request fallback dialogs.
- [components.tsx](components.tsx): modal on the native `<dialog>` (bottom sheet on small screens), dialog actions, icon button, on/off switch, notice, field, policy badge (shown in the change dialog).
- [icons.tsx](icons.tsx): inline SVG icons; no icon library.
- [store.ts](store.ts): state, actions (apply, conflict reload, fallback, deploy polling, sign-out) and the best-effort live revision.
- [api.ts](api.ts): the panel API client; calls run one at a time.
- [styles.css](styles.css): `--sw-*` semantic tokens (derived from the design system tokens, light and dark follow the system), layout, reduced motion; no inline styles anywhere.
- [i18n/](i18n/README.md): English, Portuguese and Spanish catalogs.
Parent: [../README.md](../README.md)
