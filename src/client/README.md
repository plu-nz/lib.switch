# src/client

Browser and Node SDK, exported as `@plunz/switch/client`. `createSwitchClient` returns local defaults until the first load, hydrates from the `plunz_switch_cache:<fingerprint>` entry (one per url and token), polls only while the page is visible, backs off on errors with jitter, and retries at the maximum backoff after a 401. Behaviour: [../../docs/contract.md](../../docs/contract.md#client-sdk). Tests: [../../test/client.test.ts](../../test/client.test.ts).

- [index.ts](index.ts): the SDK. `get` returns booleans, strings, numbers, arrays and objects, typed by the defaults; a value of another kind than its default reads as the default.
- [sha256.ts](sha256.ts): internal synchronous SHA-256 used for the cache fingerprint (not exported from the package).

Parent: [../README.md](../README.md)
