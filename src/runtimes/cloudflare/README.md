# src/runtimes/cloudflare

Cloudflare Worker adapter, exported as `@plunz/switch/cloudflare` (and, deprecated, `@plunz/switch/worker`): `createSwitchWorker(snapshot)` returns `{ fetch(request, env) }`, wiring `createSwitchApp` to the Worker `env`, where each `SWITCH_TOKEN_<PROJECT>_<ENV>` secret holds a token hash. Responses are identical to 0.1.0. An error that escapes the app becomes a 500 `internal` response. `parseSnapshot` is re-exported. API: [../../../docs/contract.md](../../../docs/contract.md#http-api).

- [index.ts](index.ts): the adapter.

Parent: [../README.md](../README.md)
