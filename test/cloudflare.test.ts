import { describe, expect, it } from "vitest";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { runConformance } from "./conformance.js";

const instance = {
  schemaVersion: 1,
  repository: "plu-nz/ops.switch",
  address: "https://switch.plu.nz",
  environments: { dev: { change: "direct", emergency_off: false } },
};
runConformance({ name: "cloudflare", create: (snapshot) => createSwitchWorker(snapshot) });
// The same suite with the panel on: an empty asset map serves no page, so "/" and "/panel/" stay 404.
runConformance({
  name: "cloudflare with panel",
  create: (snapshot) => createSwitchWorker(snapshot, { instance, assets: {} }),
});

describe("cloudflare adapter", () => {
  it("answers with a missing env as if no secret were set", async () => {
    const worker = createSwitchWorker({ schemaVersion: 1, revision: "local", projects: {} });
    const res = await worker.fetch(new Request("https://switch.example/healthz"), undefined as never);
    expect(res.status).toBe(200);
  });
});
