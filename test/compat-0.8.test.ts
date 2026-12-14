/**
 * Apps on 0.8 SDKs against a 0.9 instance: the unchanged 0.8.0 builds of the browser client and the
 * backend SDK (test/fixtures/v0.8) keep serving their boolean flags and the defaults of the
 * multivariate ones. The Python twins are in python/tests/test_compat_08.py.
 */
import { describe, expect, it } from "vitest";
import { compileFiles } from "../src/compiler/compile.js";
import { generateServerToken, generateToken } from "../src/compiler/token.js";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { buildRules, serializeRules } from "../src/rules.js";
import type { RulesDocument, Snapshot, SwitchEnv } from "../src/contract.js";

const REV = "0123456789abcdef0123456789abcdef01234567";
const ORIGIN = "https://switch.plu.nz";

const YAML = `project: stock
environments: [dev]
flags:
  opening_csv:
    description: A boolean flag.
    dev: { enabled: true }
  new_scanner:
    description: Another boolean flag, off.
    dev: { enabled: false }
  checkout_layout:
    description: A string flag.
    type: string
    variants: { control: v1, compact: v2 }
    off: control
    dev: { enabled: true, serve: compact }
  batch_size:
    description: A number flag.
    type: number
    variants: { small: 10, big: 50 }
    off: small
    dev: { enabled: true, serve: big }
  layout_config:
    description: A JSON flag.
    type: json
    variants: { basic: { a: 1 }, full: [1, 2] }
    off: basic
    dev: { enabled: true, serve: full }
`;

interface V08Client {
  createSwitchClient(options: Record<string, unknown>): {
    get(flag: string): unknown;
    ready: Promise<void>;
    close(): void;
  };
}
interface V08Backend {
  createSwitchBackend(options: Record<string, unknown>): {
    isEnabled(flag: string, key?: string): boolean;
    revision(): string | undefined;
    ready: Promise<void>;
    close(): void;
  };
  fromServer(options: Record<string, unknown>): unknown;
}
const load = async <T>(name: string): Promise<T> => (await import(/* @vite-ignore */ new URL(`./fixtures/v0.8/${name}.js`, import.meta.url).href)) as T;

async function instance() {
  const snapshot: Snapshot = compileFiles([{ name: "stock.yaml", text: YAML }], REV);
  const client = await generateToken("stock", "dev");
  const server = await generateServerToken("stock", "dev");
  const env: SwitchEnv = { [client.secretName]: client.hash, [server.secretName]: server.hash };
  const worker = createSwitchWorker(snapshot);
  const fetchOnWorker = ((input: RequestInfo | URL, init?: RequestInit) => worker.fetch(new Request(String(input), init), env)) as typeof fetch;
  return { snapshot, client, server, fetchOnWorker };
}

describe("a 0.9 instance with multivariate flags", () => {
  it("compiles to snapshot version 3, and /v1/flags carries mixed values", async () => {
    const { snapshot, client, fetchOnWorker } = await instance();
    expect(snapshot.schemaVersion).toBe(3);
    const res = await fetchOnWorker(`${ORIGIN}/v1/flags`, { headers: { Authorization: `Bearer ${client.token}` } });
    expect((await res.json()) as unknown).toEqual({
      flags: { batch_size: 50, checkout_layout: "v2", layout_config: [1, 2], new_scanner: false, opening_csv: true },
      revision: REV,
    });
  });
});

describe("the 0.8 browser client", () => {
  it("serves its boolean flags and the defaults of the multivariate ones", async () => {
    const { client, fetchOnWorker } = await instance();
    const { createSwitchClient } = await load<V08Client>("client");
    const sdk = createSwitchClient({
      url: ORIGIN,
      token: client.token,
      // An app on 0.8 can only declare booleans; the names of the multivariate flags are the ones it does not know, or knows as booleans.
      defaults: { opening_csv: false, new_scanner: true, checkout_layout: false, batch_size: true },
      storage: null,
      fetch: fetchOnWorker,
    });
    await sdk.ready;
    expect(sdk.get("opening_csv")).toBe(true);
    expect(sdk.get("new_scanner")).toBe(false);
    expect(sdk.get("checkout_layout")).toBe(false);
    expect(sdk.get("batch_size")).toBe(true);
    expect(sdk.get("layout_config")).toBe(false);
    sdk.close();
  });
});

describe("the 0.8 backend SDK", () => {
  it("reads a rules document with the multivariate member, keeps its booleans and answers defaults for the rest", async () => {
    const { server, fetchOnWorker, snapshot } = await instance();
    const { createSwitchBackend, fromServer } = await load<V08Backend>("backend");
    const sdk = createSwitchBackend({
      project: "stock",
      environment: "dev",
      defaults: { opening_csv: false, new_scanner: true, checkout_layout: false, batch_size: true },
      source: fromServer({ url: ORIGIN, token: server.token }),
      fetch: fetchOnWorker,
    });
    await sdk.ready;
    expect(sdk.revision()).toBe(REV);
    expect(sdk.isEnabled("opening_csv")).toBe(true);
    expect(sdk.isEnabled("new_scanner")).toBe(false);
    expect(sdk.isEnabled("checkout_layout")).toBe(false);
    expect(sdk.isEnabled("batch_size")).toBe(true);
    expect(sdk.isEnabled("layout_config")).toBe(false);
    sdk.close();
    // The document it read is the one of the contract, with the member after `flags`.
    const text = serializeRules(buildRules(snapshot, "stock", "dev"));
    const doc = JSON.parse(text) as RulesDocument & Record<string, unknown>;
    expect(Object.keys(doc)).toEqual(["schemaVersion", "revision", "project", "environment", "flags", "multivariate"]);
    expect(Object.keys(doc.flags)).toEqual(["new_scanner", "opening_csv"]);
  });

  it("reads the document as a bundled initial value too", async () => {
    const { snapshot, fetchOnWorker } = await instance();
    const { createSwitchBackend } = await load<V08Backend>("backend");
    const sdk = createSwitchBackend({
      project: "stock",
      environment: "dev",
      defaults: { opening_csv: false },
      source: { load: async () => ({ kind: "failed" }) },
      initial: JSON.parse(serializeRules(buildRules(snapshot, "stock", "dev"))),
      fetch: fetchOnWorker,
    });
    expect(sdk.revision()).toBe(REV);
    expect(sdk.isEnabled("opening_csv")).toBe(true);
    sdk.close();
  });
});
