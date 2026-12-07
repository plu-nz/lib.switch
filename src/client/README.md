# src/client

Browser and Node SDK, exported as `@plunz/switch/client`. `createSwitchClient` returns local defaults until the first load, hydrates from the `plunz_switch_cache` entry (matched to the url and token by a fingerprint), polls only while the page is visible, backs off on errors with jitter, and retries at the maximum backoff after a 401. Behaviour: [../../docs/contract.md](../../docs/contract.md#client-sdk). Tests: [../../test/client.test.ts](../../test/client.test.ts).

- [index.ts](index.ts): the SDK.

Parent: [../README.md](../README.md)
