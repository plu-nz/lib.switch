import { describe, expect, it } from "vitest";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { runConformance } from "./conformance.js";

runConformance({ name: "cloudflare", create: (snapshot) => createSwitchWorker(snapshot) });

describe("cloudflare adapter", () => {
  it("answers with a missing env as if no secret were set", async () => {
    const worker = createSwitchWorker({ schemaVersion: 1, revision: "local", projects: {} });
    const res = await worker.fetch(new Request("https://switch.example/healthz"), undefined as never);
    expect(res.status).toBe(200);
  });
});
