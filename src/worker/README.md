# src/worker

Hono Worker factory, exported as `@plunz/switch/worker`: `createSwitchWorker(snapshot)` returns `{ fetch(request, env) }`. It serves `GET /v1/flags`, `OPTIONS /v1/flags`, and `GET /healthz`, authenticates tokens against the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values, constant-time compare over every project and environment pair), and refuses any `schemaVersion` other than 1. It never calls `console.*` and never logs headers. API: [../../docs/contract.md](../../docs/contract.md#http-api).

- [index.ts](index.ts): the factory.

Parent: [../README.md](../README.md)
