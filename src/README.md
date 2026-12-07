# src

- [contract.ts](contract.ts): types, constants, regexes, and SDK/Worker interface types shared by every part. Mirrors [../docs/contract.md](../docs/contract.md).
- [rollout.ts](rollout.ts): `bucket`, `isEnabled`, `evaluate`, `serializeBody`, `etagFor`, `ifNoneMatchMatches`, and `sha256Hex`, using WebCrypto only (Workers, browsers, Node 24).
- [client/](client/README.md): SDK.
- [worker/](worker/README.md): Worker factory.
- [compiler/](compiler/README.md): compiler and CLI.

Source files import each other with `.js` extensions (NodeNext resolution). Do not use Node-only APIs in `contract.ts`, `rollout.ts`, `client/`, or `worker/`; only `compiler/` may use Node.

Parent: [../README.md](../README.md)
