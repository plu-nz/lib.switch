# src/panel-ui/src
- [main.tsx](main.tsx): entry point; creates the store and renders the app.
- [App.tsx](App.tsx): header, sign-in view, project and flag list, pull requests, status bar, dialog host.
- [dialogs.tsx](dialogs.tsx): change, create flag, describe, delete (type the name), create project, and the pull request fallback.
- [components.tsx](components.tsx): modal on the native `<dialog>`, dialog actions, the on/off switch.
- [store.ts](store.ts): state, actions (apply, conflict reload, fallback, deploy polling, sign-out).
- [api.ts](api.ts): the panel API client; calls run one at a time.
- [styles.css](styles.css): layout on the design system tokens; reduced motion; no inline styles anywhere.
- [i18n/](i18n/README.md): English, Portuguese and Spanish catalogs.
Parent: [../README.md](../README.md)
