# test

Vitest suites, run with `pnpm test`.

- [vectors.json](vectors.json): shared test vectors (bucket, ETag, token hash). They were computed independently in Python; the TypeScript implementation must reproduce them. If one ever mismatches, recompute with an independent tool and find out which side is wrong before changing the file.
- [rollout.test.ts](rollout.test.ts): vectors, evaluation rules, ETag and `If-None-Match` handling, name patterns.
- [compiler.test.ts](compiler.test.ts): golden snapshot, schema violations, cross-checks, revision precedence, CLI, and `set` formatting preservation.
- [worker.test.ts](worker.test.ts): HTTP API through `app.request`-style calls: auth, isolation, ETag and 304, keys, rollout distribution, CORS, routing, logging.
- [fixtures/](fixtures/README.md): YAML inputs and the hand-written golden snapshot.
- [client.test.ts](client.test.ts): SDK behaviour with a fake fetch, fake timers, and stubbed document and window events.
- [sha256.test.ts](sha256.test.ts): known vectors for the SDK's internal SHA-256.

Parent: [../README.md](../README.md)
