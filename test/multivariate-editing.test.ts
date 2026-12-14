/// <reference types="node" />
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { run, type CliIo } from "../src/compiler/run.js";
import type { InstanceData, PanelState, Snapshot, SwitchEnv } from "../src/contract.js";
import { ReplayConflict, checkFile, createFlag, diffOps, replayFile, setFlag } from "../src/flags/standalone.js";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { toBase64Url } from "../src/server/panel/crypto.js";
import { GithubMock, blobSha } from "./github-mock.js";

const opts = { name: "stock.yaml", project: "stock" };
const FILE = `# Stock flags
project: stock
environments: [dev, prod]
segments:
  beta:
    description: Beta testers
    keys: [u1, u2]
flags:
  # Checkout layout.
  checkout_layout:
    description: "Layout of the checkout"
    type: string
    variants:
      compact: "v2"
      control: "v1"
    off: control
    dev: { enabled: true, serve: compact }
    prod: { enabled: false, serve: control } # not yet
  batch_size:
    description: "Batch size"
    type: number
    variants:
      big: 25
      small: 10
    off: small
    dev: { enabled: true, split: { big: 50, small: 50 }, targets: { big: ["@beta"] } }
    prod: { enabled: false }
  new_scanner:
    description: "Scanner v2"
    dev: { enabled: true }
    prod: { enabled: false, rollout: 10 }
`;
const flagsOf = (text: string) => checkFile({ name: "stock.yaml", text }).data?.flags ?? {};
const stateOf = (text: string, flag: string, env: string) => flagsOf(text)[flag]?.[env];

describe("setFlag on multivariate flags", () => {
  it("toggles enabled in place, keeping the comment", () => {
    const next = setFlag(FILE, { ...opts, env: "prod", flag: "checkout_layout", enabled: true });
    expect(next).toContain("prod: { enabled: true, serve: control } # not yet");
  });

  it("serves another variant, replacing a split", () => {
    const next = setFlag(FILE, { ...opts, env: "dev", flag: "batch_size", serve: "big" });
    expect(stateOf(next, "batch_size", "dev")).toEqual({ enabled: true, serve: "big", targets: { big: ["@beta"] } });
    expect(next).toContain('dev: { enabled: true, serve: big, targets: { big: ["@beta"] } }');
  });

  it("switches a serve to a split and back, leaving every other line alone", () => {
    const split = setFlag(FILE, { ...opts, env: "dev", flag: "checkout_layout", split: { compact: 30, control: 70 } });
    expect(stateOf(split, "checkout_layout", "dev")).toEqual({ enabled: true, split: { compact: 30, control: 70 } });
    expect(split).toContain("dev: { enabled: true, split: { compact: 30, control: 70 } }");
    const back = setFlag(split, { ...opts, env: "dev", flag: "checkout_layout", serve: "compact" });
    expect(back).toBe(FILE.replace("dev: { enabled: true, serve: compact }", "dev: { enabled: true, serve: compact }"));
  });

  it("replaces and removes targets, keeping @ references as written", () => {
    const next = setFlag(FILE, { ...opts, env: "dev", flag: "batch_size", targets: { small: ["u9", "@beta"] } });
    expect(stateOf(next, "batch_size", "dev")).toEqual({ enabled: true, split: { big: 50, small: 50 }, targets: { small: ["u9", "@beta"] } });
    const none = setFlag(next, { ...opts, env: "dev", flag: "batch_size", targets: {} });
    expect(stateOf(none, "batch_size", "dev")).toEqual({ enabled: true, split: { big: 50, small: 50 } });
  });

  it("changes enabled together with the rule in one edit", () => {
    const next = setFlag(FILE, { ...opts, env: "prod", flag: "batch_size", enabled: true, serve: "big" });
    expect(stateOf(next, "batch_size", "prod")).toEqual({ enabled: true, serve: "big" });
  });

  it("rewrites a state written in block style", () => {
    const block = FILE.replace("dev: { enabled: true, serve: compact }", "dev:\n      enabled: true\n      serve: compact");
    const next = setFlag(block, { ...opts, env: "dev", flag: "checkout_layout", serve: "control" });
    expect(stateOf(next, "checkout_layout", "dev")).toEqual({ enabled: true, serve: "control" });
    expect(next).toContain("# Checkout layout.");
  });

  it("refuses what the file would not accept", () => {
    const set = (o: object) => () => setFlag(FILE, { ...opts, env: "dev", flag: "checkout_layout", ...o });
    expect(set({ serve: "nope" })).toThrow(/not a variant/);
    expect(set({ split: { compact: 60, control: 60 } })).toThrow(/sum to 100|<= 100/);
    expect(set({ split: { compact: 50, other: 50 } })).toThrow(/not a variant/);
    expect(set({ targets: { compact: ["a"], control: ["a"] } })).toThrow(/targeted at both/);
    expect(set({ serve: "compact", split: { compact: 100, control: 0 } })).toThrow(/either --serve or --split/);
    expect(set({ rollout: 50 })).toThrow(/no rollout/);
    expect(() => setFlag(FILE, { ...opts, env: "dev", flag: "new_scanner", serve: "x" })).toThrow(/boolean flag/);
    expect(() => setFlag(FILE, { ...opts, env: "dev", flag: "new_scanner", targets: {} })).toThrow(/boolean flag/);
  });

  it("refuses to enable a state that has no rule", () => {
    expect(() => setFlag(FILE, { ...opts, env: "prod", flag: "batch_size", enabled: true })).toThrow(/needs serve or split/);
  });
});

describe("createFlag with a type", () => {
  const create = (o: object, text = FILE) =>
    createFlag(text, { ...opts, flag: "retries", description: "How often to retry", type: "number", variants: { few: 1, many: 5 }, off: "few", ...o });

  it("writes the type, variants and off, and a disabled state serving off in every environment", () => {
    const next = create({});
    expect(next).toContain("  retries:\n    description: \"How often to retry\"\n    type: number\n    variants:\n      few: 1\n      many: 5\n    off: few\n    dev: { enabled: false, serve: few }\n    prod: { enabled: false, serve: few }");
    expect(flagsOf(next)["retries"]?.["variants"]).toEqual({ few: 1, many: 5 });
    expect(next.startsWith(FILE.trimEnd())).toBe(true);
  });

  it("creates a string flag with an enabled environment and a lifetime", () => {
    const next = create({ type: "string", variants: { a: "x y", b: "q" }, off: "b", lifetime: "permanent", states: { dev: { enabled: true, serve: "a" } } });
    expect(stateOf(next, "retries", "dev")).toEqual({ enabled: true, serve: "a" });
    expect(flagsOf(next)["retries"]).toMatchObject({ type: "string", lifetime: "permanent", variants: { a: "x y", b: "q" } });
  });

  it("refuses an unknown off, a single variant, and a missing variants map", () => {
    expect(() => create({ off: "zzz" })).toThrow(/not a variant/);
    expect(() => create({ variants: { only: 1 }, off: "only" })).toThrow();
    expect(() => create({ variants: undefined })).toThrow();
  });
});

describe("replay of multivariate changes", () => {
  const run1 = (base: string, head: string, current: string) => replayFile({ name: "stock.yaml", base, head, current });

  it("replays a serve to split switch and a targets edit onto a newer main", () => {
    const head = setFlag(
      setFlag(FILE, { ...opts, env: "dev", flag: "checkout_layout", split: { compact: 20, control: 80 } }),
      { ...opts, env: "dev", flag: "batch_size", targets: { small: ["u7"] } },
    );
    const current = setFlag(FILE, { ...opts, env: "prod", flag: "new_scanner", enabled: true });
    const result = run1(FILE, head, current);
    expect(result.ops.map((o) => o.type)).toEqual(["set", "set"]);
    expect(stateOf(result.text, "checkout_layout", "dev")).toEqual({ enabled: true, split: { compact: 20, control: 80 } });
    expect(stateOf(result.text, "batch_size", "dev")).toMatchObject({ targets: { small: ["u7"] } });
    expect(stateOf(result.text, "new_scanner", "prod")).toMatchObject({ enabled: true });
    expect(result.text).toContain("# Checkout layout.");
  });

  it("replays a split to serve switch", () => {
    const head = setFlag(FILE, { ...opts, env: "dev", flag: "batch_size", serve: "big" });
    const current = setFlag(FILE, { ...opts, env: "prod", flag: "new_scanner", enabled: true });
    expect(stateOf(run1(FILE, head, current).text, "batch_size", "dev")).toMatchObject({ serve: "big" });
  });

  it("refuses when main changed the rule or the targets to something else", () => {
    const head = setFlag(FILE, { ...opts, env: "dev", flag: "checkout_layout", split: { compact: 20, control: 80 } });
    const current = setFlag(FILE, { ...opts, env: "dev", flag: "checkout_layout", serve: "control" });
    expect(() => run1(FILE, head, current)).toThrow(ReplayConflict);
    const headT = setFlag(FILE, { ...opts, env: "dev", flag: "batch_size", targets: { small: ["u7"] } });
    const currentT = setFlag(FILE, { ...opts, env: "dev", flag: "batch_size", targets: { big: ["u8"] } });
    expect(() => run1(FILE, headT, currentT)).toThrow(/changed on main \(targets\)/);
  });

  it("treats a rule main already holds as applied", () => {
    const head = setFlag(FILE, { ...opts, env: "dev", flag: "checkout_layout", serve: "control" });
    const current = setFlag(head, { ...opts, env: "prod", flag: "new_scanner", enabled: true });
    expect(run1(FILE, head, current).applied).toBe(true);
  });

  it("adds a multivariate flag with its states, and refuses edits to variants", () => {
    const head = createFlag(FILE, { ...opts, flag: "retries", description: "Retries", type: "number", variants: { few: 1, many: 5 }, off: "few", states: { dev: { enabled: true, serve: "many" } } });
    const current = setFlag(FILE, { ...opts, env: "prod", flag: "new_scanner", enabled: true });
    const result = run1(FILE, head, current);
    expect(result.ops).toEqual([{ type: "add", flag: "retries" }]);
    expect(stateOf(result.text, "retries", "dev")).toEqual({ enabled: true, serve: "many" });
    const edited = FILE.replace("compact: \"v2\"", "compact: \"v3\"");
    expect(() => diffOps(checkFile({ name: "stock.yaml", text: FILE }).data!, checkFile({ name: "stock.yaml", text: edited }).data!)).toThrow(/type or variants/);
  });

  it("refuses a pull request that adds a JSON flag", () => {
    const json = FILE.replace("flags:\n", 'flags:\n  cfg:\n    description: "Config"\n    type: json\n    variants:\n      a: { x: 1 }\n      b: [1]\n    off: a\n    dev: { enabled: false }\n    prod: { enabled: false }\n');
    expect(() => diffOps(checkFile({ name: "stock.yaml", text: FILE }).data!, checkFile({ name: "stock.yaml", text: json }).data!)).toThrow(/JSON/);
  });
});

// ---- the panel API ---------------------------------------------------------------------------------

const ORIGIN = "https://switch.plu.nz";
const SNAPSHOT: Snapshot = { schemaVersion: 1, revision: "0123456789abcdef0123456789abcdef01234567", projects: {} };
const SECRETS: SwitchEnv = {
  SWITCH_SESSION_KEY: toBase64Url(new Uint8Array(32).fill(7)),
  SWITCH_GITHUB_CLIENT_ID: "Iv1.client",
  SWITCH_GITHUB_CLIENT_SECRET: "client-secret",
};
const INSTANCE: InstanceData = {
  schemaVersion: 1,
  repository: "plu-nz/ops.switch",
  address: ORIGIN,
  environments: { dev: { change: "direct", emergency_off: false }, prod: { change: "pull_request", emergency_off: true } },
};
let gh: GithubMock;
const jar = new Map<string, string>();
let clock: number;
let worker: ReturnType<typeof createSwitchWorker>;

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const cookies = [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
  if (cookies) headers.set("Cookie", cookies);
  const res = await worker.fetch(new Request(ORIGIN + path, { ...init, headers, redirect: "manual" }), SECRETS);
  for (const line of res.headers.getSetCookie()) {
    const [pair = "", ...attrs] = line.split("; ");
    const eq = pair.indexOf("=");
    if (attrs.includes("Max-Age=0")) jar.delete(pair.slice(0, eq));
    else jar.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
  return res;
}
const post = (path: string, body: unknown) =>
  call(path, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Switch-Panel": "1" } });
const mainFile = () => gh.branches["main"]?.["flags/stock.yaml"] as string;
async function change(body: Record<string, unknown>, text = mainFile()) {
  return post("/panel/api/changes", { project: "stock", sha: await blobSha(text), ...body });
}
const stateJson = async () => (await (await call("/panel/api/state")).json()) as PanelState;

describe("panel API with multivariate flags", () => {
  beforeEach(async () => {
    gh = new GithubMock();
    gh.branches["main"] = { "flags/stock.yaml": FILE };
    jar.clear();
    clock = Date.parse("2026-03-04T05:06:07.089Z");
    worker = createSwitchWorker(SNAPSHOT, { instance: INSTANCE, fetch: gh.fetch, now: () => clock, wait: async () => {} });
    const login = await call("/panel/auth/login");
    const loc = new URL(login.headers.get("Location") as string);
    gh.challenge = loc.searchParams.get("code_challenge") as string;
    await call(`/panel/auth/callback?code=${gh.validCode}&state=${loc.searchParams.get("state")}`);
  });

  it("shows the type, variants, off, serve, split and targets of a flag; a boolean flag shows none of them", async () => {
    const stock = (await stateJson()).projects["stock"]!;
    expect(stock.flags["checkout_layout"]).toMatchObject({
      type: "string",
      variants: { compact: "v2", control: "v1" },
      off: "control",
      states: { dev: { enabled: true, serve: "compact" }, prod: { enabled: false, serve: "control" } },
    });
    expect(stock.flags["batch_size"]?.states["dev"]).toEqual({ enabled: true, rollout: 100, split: { big: 50, small: 50 }, targets: { big: ["@beta"] } });
    expect(stock.flags["new_scanner"]).not.toHaveProperty("type");
    expect(stock.flags["new_scanner"]?.states["prod"]).toEqual({ enabled: false, rollout: 10 });
  });

  it("commits a serve change with a readable message", async () => {
    const res = await change({ type: "set", environment: "dev", flag: "checkout_layout", serve: "control" });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    expect(stateOf(mainFile(), "checkout_layout", "dev")).toEqual({ enabled: true, serve: "control" });
    expect(gh.calls.some((c) => JSON.stringify(c.body ?? "").includes("flags: set stock/dev/checkout_layout serve=control"))).toBe(true);
  });

  it("commits a split and targets", async () => {
    const res = await change({ type: "set", environment: "dev", flag: "checkout_layout", split: { compact: 25, control: 75 }, targets: { compact: ["u1"] } });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    expect(stateOf(mainFile(), "checkout_layout", "dev")).toEqual({ enabled: true, split: { compact: 25, control: 75 }, targets: { compact: ["u1"] } });
    expect(gh.calls.some((c) => JSON.stringify(c.body ?? "").includes("split=compact:25,control:75"))).toBe(true);
  });

  it("opens a pull request for a pull request environment", async () => {
    const res = await change({ type: "set", environment: "prod", flag: "checkout_layout", enabled: true, serve: "compact" });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { route: string; pullRequest?: { number: number } };
    expect(body.route).toBe("pull_request");
    expect(mainFile()).toBe(FILE);
  });

  it("creates a string flag through the API", async () => {
    const res = await change({
      type: "create_flag",
      flag: "banner_text",
      description: "Banner text",
      flagType: "string",
      variants: { hello: "Hello", bye: "Bye" },
      off: "hello",
      states: { dev: { enabled: true, serve: "bye" } },
    });
    expect(res.status, JSON.stringify(await res.clone().json())).toBe(200);
    // A project with a pull request environment opens a pull request for a new flag.
    const branch = ((await res.json()) as { pullRequest: { branch: string } }).pullRequest.branch;
    const text = gh.branches[branch]?.["flags/stock.yaml"] as string;
    expect(stateOf(text, "banner_text", "dev")).toEqual({ enabled: true, serve: "bye" });
    expect(stateOf(text, "banner_text", "prod")).toEqual({ enabled: false, serve: "hello" });
  });

  it("keeps a multivariate pull request alive across an update with main", async () => {
    const opened = await change({ type: "set", environment: "prod", flag: "checkout_layout", enabled: true, split: { compact: 40, control: 60 }, targets: { compact: ["u5"] } });
    expect(opened.status, JSON.stringify(await opened.clone().json())).toBe(200);
    const pr = ((await opened.json()) as { pullRequest: { number: number; branch: string } }).pullRequest;
    // Main moves on: another change to the same file, merged first.
    const other = await change({ type: "set", environment: "dev", flag: "batch_size", serve: "small" });
    expect(other.status, JSON.stringify(await other.clone().json())).toBe(200);
    const update = await post(`/panel/api/pulls/${pr.number}/update`, { sha: gh.heads[pr.branch] });
    expect(update.status, JSON.stringify(await update.clone().json())).toBe(200);
    const branch = gh.branches[pr.branch]?.["flags/stock.yaml"] as string;
    expect(stateOf(branch, "checkout_layout", "prod")).toEqual({ enabled: true, split: { compact: 40, control: 60 }, targets: { compact: ["u5"] } });
    expect(stateOf(branch, "batch_size", "dev")).toMatchObject({ serve: "small" });
    expect(branch).toContain("# Checkout layout.");
    const merged = await post(`/panel/api/pulls/${pr.number}/merge`, { sha: gh.heads[pr.branch] });
    expect(merged.status, JSON.stringify(await merged.clone().json())).toBe(200);
    expect(stateOf(mainFile(), "checkout_layout", "prod")).toMatchObject({ enabled: true, split: { compact: 40, control: 60 } });
  });

  it("answers 400 or 422 for every wrong body and writes nothing", async () => {
    const bodies: Record<string, unknown>[] = [
      { type: "set", environment: "dev", flag: "checkout_layout", serve: "Bad Name" },
      { type: "set", environment: "dev", flag: "checkout_layout", serve: "a", split: { a: 100 } },
      { type: "set", environment: "dev", flag: "checkout_layout", split: { compact: 1.5, control: 98.5 } },
      { type: "set", environment: "dev", flag: "checkout_layout", split: { compact: 60, control: 60 } },
      { type: "set", environment: "dev", flag: "checkout_layout", targets: { compact: "u1" } },
      { type: "set", environment: "dev", flag: "checkout_layout", targets: { compact: ["a"], control: ["a"] } },
      { type: "set", environment: "dev", flag: "checkout_layout", rollout: 10 },
      { type: "set", environment: "dev", flag: "new_scanner", serve: "x" },
      { type: "set", environment: "dev", flag: "checkout_layout", serve: "nope" },
      { type: "create_flag", flag: "x", description: "x", flagType: "json", variants: { a: 1, b: 2 }, off: "a" },
      { type: "create_flag", flag: "x", description: "x", flagType: "string", variants: { a: 1, b: "x" }, off: "a" },
      { type: "create_flag", flag: "x", description: "x", flagType: "number", variants: { a: 1, b: Infinity }, off: "a" },
      { type: "create_flag", flag: "x", description: "x", flagType: "string", variants: { a: "1", b: "2" } },
      { type: "create_flag", flag: "x", description: "x", flagType: "string", variants: { a: "1", b: "2" }, off: "zz" },
      { type: "create_flag", flag: "x", description: "x", variants: { a: "1", b: "2" }, off: "a" },
    ];
    for (const body of bodies) {
      const res = await change(body);
      expect([400, 422], JSON.stringify(body)).toContain(res.status);
    }
    expect(mainFile()).toBe(FILE);
  });
});

// ---- the CLI ---------------------------------------------------------------------------------------

describe("switch set --serve and --split", () => {
  function setup() {
    const dir = mkdtempSync(join(tmpdir(), "switch-mv-"));
    writeFileSync(join(dir, "stock.yaml"), FILE);
    const out: string[] = [];
    const err: string[] = [];
    const io = { cwd: dir, stdout: (s: string) => void out.push(s), stderr: (s: string) => void err.push(s), env: {} } as unknown as CliIo;
    return { dir, err, io, read: () => readFileSync(join(dir, "stock.yaml"), "utf8") };
  }
  const args = (...rest: string[]) => ["set", ".", "--project", "stock", "--env", "dev", ...rest];

  it("serves a variant", async () => {
    const s = setup();
    expect(await run(args("--flag", "checkout_layout", "--serve", "control"), s.io)).toBe(0);
    expect(stateOf(s.read(), "checkout_layout", "dev")).toEqual({ enabled: true, serve: "control" });
  });

  it("sets a split", async () => {
    const s = setup();
    expect(await run(args("--flag", "checkout_layout", "--split", "compact:10,control:90"), s.io)).toBe(0);
    expect(stateOf(s.read(), "checkout_layout", "dev")).toEqual({ enabled: true, split: { compact: 10, control: 90 } });
  });

  it("rejects bad values and a rollout on a multivariate flag with a clear message", async () => {
    const s = setup();
    expect(await run(args("--flag", "checkout_layout", "--serve", "Nope"), s.io)).toBe(2);
    expect(await run(args("--flag", "checkout_layout", "--split", "compact:10"), s.io)).toBe(1);
    expect(await run(args("--flag", "checkout_layout", "--split", "compact=10"), s.io)).toBe(2);
    expect(await run(args("--flag", "checkout_layout", "--serve", "compact", "--split", "compact:100,control:0"), s.io)).toBe(1);
    expect(await run(args("--flag", "checkout_layout", "--rollout", "50"), s.io)).toBe(1);
    expect(s.err.join("")).toContain("multivariate flag and has no rollout");
    expect(await run(args("--flag", "new_scanner", "--serve", "x"), s.io)).toBe(1);
    expect(s.read()).toBe(FILE);
  });
});

describe("toggle workflow and multivariate flags", () => {
  it("lists multivariate flags with the others in the generated toggle", async () => {
    const { flagTargets, renderToggleWorkflow } = await import("../src/flags/toggle-workflow.js");
    const data = checkFile({ name: "stock.yaml", text: FILE }).data!;
    const targets = flagTargets([data]);
    expect(targets).toEqual(["stock/checkout_layout", "stock/batch_size", "stock/new_scanner"]);
    const text = renderToggleWorkflow({ ref: "v0.9.0", flags: targets, environments: ["dev", "prod"] });
    for (const t of targets) expect(text).toContain(`- ${t}`);
  });

  it("documents in the reusable workflow that rollout is for boolean flags", () => {
    const text = readFileSync(new URL("../.github/workflows/instance-toggle.yml", import.meta.url), "utf8");
    expect(text).toContain("for boolean flags only");
    expect(text).toContain("fails the run with the message of `switch set`");
  });
});
