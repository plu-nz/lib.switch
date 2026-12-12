# src

- [contract.ts](contract.ts): types, constants, regexes, and SDK, adapter, and configuration types shared by every part. Mirrors [../docs/contract.md](../docs/contract.md).
- [rollout.ts](rollout.ts): `bucket`, `isEnabled`, their synchronous twins `bucketSync` and `isEnabledSync`, `evaluate`, `serializeBody`, `etagFor`, `ifNoneMatchMatches`, and `sha256Hex`, using WebCrypto only (Workers, browsers, Node 24).
- [flags/](flags/README.md): flags parsing, validation, and comment-preserving edits shared by the CLI and the panel.
- [client/](client/README.md): SDK.
- [backend/](backend/README.md): server-side SDK (local evaluation, polling, GitHub and server sources).
- [server/](server/README.md): runtime-neutral Hono app.
- [runtimes/](runtimes/README.md): runtime adapters (Cloudflare Worker).
- [panel-ui/](panel-ui/README.md): the panel single-page app (source; embedded into the server by the build).
- [compiler/](compiler/README.md): compiler and CLI.

Source files import each other with `.js` extensions (NodeNext resolution). Do not use Node-only APIs in `contract.ts`, `rollout.ts`, `client/`, `backend/`, `server/`, or `runtimes/`; only `compiler/` may use Node.

Parent: [../README.md](../README.md)
