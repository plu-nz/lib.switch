# test

Vitest suites, run with `pnpm test`.

- [vectors.json](vectors.json): shared test vectors (bucket, ETag, token hash). They were computed independently in Python; the TypeScript implementation must reproduce them. If one ever mismatches, recompute with an independent tool and find out which side is wrong before changing the file.
- [rollout.test.ts](rollout.test.ts): vectors, evaluation rules, ETag and `If-None-Match` handling, name patterns.

Parent: [../README.md](../README.md)
