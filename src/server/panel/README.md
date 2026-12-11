# src/server/panel
The panel, enabled by the `panel` option of `createSwitchApp` and `createSwitchWorker`. Fetch API and WebCrypto only; the GitHub transport is injected (`fetch`). Never logs. Rules: [../../../docs/contract.md](../../../docs/contract.md#panel).
- [index.ts](index.ts): `createPanel`: routing, request protection, auth routes, and the panel API.
- [session.ts](session.ts): the encrypted session and sign-in cookies, code exchange, refresh, and revocation.
- [crypto.ts](crypto.ts): base64url, AES-GCM sealing, PKCE.
- [cookies.ts](cookies.ts): cookie parsing and serialisation.
- [github.ts](github.ts): GitHub REST client and the repository operations the panel needs; maps failures to panel errors.
- [changes.ts](changes.ts): validates a change, edits the file, and routes it to a direct commit or a pull request.
- [state.ts](state.ts): reads flags and pull requests for `GET /panel/api/state` and deploy runs for `GET /panel/api/deploys`.
- [instance.ts](instance.ts): validates the content of `.switch/instance.json`.
- [assets.ts](assets.ts): the placeholder page and the security headers of panel responses.
- [failure.ts](failure.ts): `PanelFailure`, the error the router turns into a JSON response.
Parent: [../README.md](../README.md)
