# src/runtimes/node

Node adapter, exported as `@plunz/switch/node`: `createSwitchNodeServer` serves the runtime-neutral app on `@hono/node-server` and keeps the snapshot fresh from a file or a GitHub branch (ETag polling; the last good snapshot stays when a fetch or a parse fails). It is also what `switch serve` runs.

- [index.ts](index.ts): the adapter.
- [github.ts](github.ts): reads one file of a GitHub branch with an ETag (may be unified with the backend SDK reader later).

Parent: [../README.md](../README.md)
