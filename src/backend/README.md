# src/backend
Server-side SDK, exported as `@plunz/switch/backend`. `createSwitchBackend` keeps a local copy of the rules of one project and environment, polls it with conditional requests, and answers `isEnabled` (boolean flags) and `get` (any flag type, 0.9) synchronously. Runtime-neutral (Workers, Node, Bun, Deno).
- [backoff.ts](backoff.ts): the retry delay after a failed poll, shared with the Node runtime.
- [index.ts](index.ts): `createSwitchBackend`, polling, backoff and the fail-safe rules.
- [sources.ts](sources.ts): `fromServer` (`/v1/rules` with a server token) and `fromGitHub` (the snapshot branch through the contents API, with a token or a backend App), and the rate-limit headers.
- [auth.ts](auth.ts): GitHub App authentication with WebCrypto: the PKCS#1 to PKCS#8 wrap, the RS256 JWT, and the installation-token cache rule.

Parent: [../README.md](../README.md)
