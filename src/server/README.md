# src/server

Runtime-neutral Switch server, exported as `@plunz/switch/server`: `createSwitchApp(snapshot, { secret })` returns a Hono app serving `GET /v1/flags`, `OPTIONS /v1/flags`, and `GET /healthz`. `secret(name, c)` returns the token hash for `SWITCH_TOKEN_<PROJECT>_<ENV>`. It authenticates tokens with a constant-time compare over every project and environment pair, and refuses any `schemaVersion` other than 1. Only the Fetch API and WebCrypto are used; no Node or Cloudflare APIs. It never calls `console.*` and never logs headers. API: [../../docs/contract.md](../../docs/contract.md#http-api).

- [index.ts](index.ts): `createSwitchApp` and `parseSnapshot`.
- [panel/](panel/README.md): the panel (single-page app, GitHub sign-in, panel API), enabled by the `panel` option.
- [http.ts](http.ts): response helpers shared with the adapters (not public API).

Parent: [../README.md](../README.md)
