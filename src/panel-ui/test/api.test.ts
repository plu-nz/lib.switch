import { describe, expect, it } from "vitest";
import { ApiError, createApi } from "../src/api.js";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("api client", () => {
  it("sends the panel header and JSON on POST only", async () => {
    const calls: { path: string; init: RequestInit }[] = [];
    const api = createApi(async (input, init) => {
      calls.push({ path: String(input), init: init ?? {} });
      return json(200, { ok: true });
    });
    await api.session();
    await api.change({ type: "create_project", project: "p" });
    const get = calls[0]!.init.headers as Record<string, string>;
    const post = calls[1]!.init.headers as Record<string, string>;
    expect(calls[0]!.path).toBe("/panel/api/session");
    expect(get["X-Switch-Panel"]).toBeUndefined();
    expect(post["X-Switch-Panel"]).toBe("1");
    expect(post["Content-Type"]).toBe("application/json");
    expect(calls[1]!.init.body).toBe('{"type":"create_project","project":"p"}');
  });
  it("runs calls one at a time, in order", async () => {
    let running = 0;
    let peak = 0;
    const order: string[] = [];
    const api = createApi(async (input) => {
      running++;
      peak = Math.max(peak, running);
      order.push(String(input));
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return json(200, {});
    });
    await Promise.all([api.session(), api.state(), api.deploys("a".repeat(40))]);
    expect(peak).toBe(1);
    expect(order).toEqual(["/panel/api/session", "/panel/api/state", `/panel/api/deploys?sha=${"a".repeat(40)}`]);
  });
  it("keeps the queue going after a failure", async () => {
    let n = 0;
    const api = createApi(async () => (n++ === 0 ? json(401, { error: "unauthorized" }) : json(200, { login: "x" })));
    const first = api.session();
    const second = api.session();
    await expect(first).rejects.toMatchObject({ status: 401, code: "unauthorized" });
    await expect(second).resolves.toEqual({ login: "x" });
  });
  it("maps error bodies and network failures", async () => {
    const api = createApi(async () => json(409, { error: "branch_protected", fallback: "pull_request" }));
    const error = await api.state().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "branch_protected", fallback: "pull_request" });
    const down = createApi(async () => {
      throw new TypeError("offline");
    });
    await expect(down.state()).rejects.toMatchObject({ code: "network" });
    const html = createApi(async () => new Response("<html>", { status: 502 }));
    await expect(html.state()).rejects.toMatchObject({ status: 502, code: "internal" });
  });
});
