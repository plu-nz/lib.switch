import { describe, expect, it } from "vitest";
import { generateToken } from "../src/compiler/token.js";
import type { Snapshot } from "../src/contract.js";
import { createSwitchApp, parseSnapshot } from "../src/server/index.js";
import { parseSnapshot as parseFromCloudflare } from "../src/runtimes/cloudflare/index.js";

const snapshot: Snapshot = {
  schemaVersion: 1,
  revision: "local",
  projects: { stock: { environments: { prod: { opening_csv: { enabled: true, rollout: 100 } } } } },
};

describe("createSwitchApp", () => {
  it("reads token hashes through secret(name) and needs no runtime env", async () => {
    const t = await generateToken("stock", "prod");
    const asked: string[] = [];
    const app = createSwitchApp(snapshot, {
      secret: (name) => {
        asked.push(name);
        return name === t.secretName ? t.hash : undefined;
      },
    });
    const res = await app.request("https://switch.example/v1/flags", {
      headers: { Authorization: `Bearer ${t.token}` },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ flags: { opening_csv: true }, revision: "local" });
    expect(asked).toEqual(["SWITCH_TOKEN_STOCK_PROD"]);
  });

  it("answers 401 when secret returns undefined", async () => {
    const t = await generateToken("stock", "prod");
    const app = createSwitchApp(snapshot, { secret: () => undefined });
    const res = await app.request("https://switch.example/v1/flags", {
      headers: { Authorization: `Bearer ${t.token}` },
    });
    expect(res.status).toBe(401);
  });

  it("validates the snapshot at creation", () => {
    expect(() => createSwitchApp({ schemaVersion: 2 }, { secret: () => undefined })).toThrow(
      /invalid snapshot/,
    );
  });

  it("exports the same parseSnapshot from ./server and ./cloudflare", () => {
    expect(parseFromCloudflare).toBe(parseSnapshot);
  });
});
