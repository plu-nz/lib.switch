# docs

- [contract.md](contract.md): the exact contract between the compiler, the Worker, and the SDK: names, YAML, snapshot, HTTP API, tokens, SDK behaviour, packaging and versioning.
- [adopting.md](adopting.md): starting an instance (stub until the release workstream).
- [panel-sign-in.md](panel-sign-in.md): how panel sign-in works, why it needs a GitHub App, and what protects each step, with a sequence diagram.
- [plan-0.2.md](plan-0.2.md): plan for 0.2, the self-hosted kit (runtime-neutral server, `switch.config.yaml`, reusable workflows, `switch init` and `switch provision`, attested releases).
- [plan-0.4.md](plan-0.4.md): plan for 0.4, backends (key lists, rules document and server tokens, the snapshot branch, the backend SDK, Python, the Node runtime).
- [plan-0.3.md](plan-0.3.md): plan for 0.3, the panel (GitHub sign-in, flag CRUD by commit or pull request, localized mobile-first UI).
- [plan-0.8.md](plan-0.8.md): plan for 0.8, flag lifecycle (`lifetime`, `expires`, stale-flag warnings) and named segments of rollout keys, with no SDK or API change.
- [plan-0.9.md](plan-0.9.md): plan for 0.9, multivariate flags (string, number and JSON variants with `serve`, `split` and `targets`), compatible with 0.8 SDKs.

Parent: [../README.md](../README.md). Decision record: `decisions/2026-12-07-switch-feature-flags.md` in the PLUNZ context repository.
