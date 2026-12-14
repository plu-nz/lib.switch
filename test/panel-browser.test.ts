// Drives the built panel in headless Chromium against the real Worker, an in-memory GitHub and a
// fake OAuth endpoint. Requests to the instance origin never reach a network: Playwright routes
// them into `worker.fetch`. Skipped when Chromium cannot be launched (set SWITCH_PANEL_SHOTS=<dir>
// to also save mobile screenshots in every language).
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Browser, BrowserContext, Page, Route } from "playwright";
import { createSwitchWorker } from "../src/runtimes/cloudflare/index.js";
import { toBase64Url } from "../src/server/panel/crypto.js";
import type { InstanceData, Snapshot, SwitchEnv } from "../src/contract.js";
import { GithubMock } from "./github-mock.js";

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
  environments: {
    dev: { change: "direct", emergency_off: false },
    prod: { change: "pull_request", emergency_off: true },
  },
};
const STOCK = `project: stock
environments: [dev, prod]
flags:
  opening_csv:
    description: "Export the opening stock as CSV"
    dev: { enabled: true }
    prod: { enabled: true }
  new_scanner:
    description: "Scanner v2"
    dev: { enabled: false }
    prod: { enabled: false }
  old_flag:
    description: "To be removed"
    dev: { enabled: false }
    prod: { enabled: false }
`;

async function launch(): Promise<Browser | undefined> {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch();
  } catch (error) {
    console.warn(`panel-browser: skipped, Chromium cannot start (${String(error).split("\n")[0]})`);
    return undefined;
  }
}
const browser = await launch();
const shots = process.env["SWITCH_PANEL_SHOTS"];

afterAll(async () => {
  await browser?.close();
});

let gh: GithubMock;
let worker: ReturnType<typeof createSwitchWorker>;

async function forward(route: Route): Promise<void> {
  const req = route.request();
  const headers = new Headers(await req.allHeaders());
  headers.delete("content-length");
  const body = req.postDataBuffer();
  const res = await worker.fetch(
    new Request(req.url(), { method: req.method(), headers, ...(body ? { body: new Uint8Array(body) } : {}), redirect: "manual" }),
    SECRETS,
  );
  const out: Record<string, string> = {};
  res.headers.forEach((value, key) => {
    if (key !== "set-cookie") out[key] = value;
  });
  // The fake OAuth endpoint. Chromium does not route a redirect hop to another origin, so the
  // redirect to GitHub's authorize page is answered here: "authorize" at once, with a valid code.
  const location = res.headers.get("location");
  if (location?.startsWith("https://github.com/login/oauth/authorize?")) {
    const url = new URL(location);
    gh.challenge = url.searchParams.get("code_challenge") as string;
    out["location"] = `${ORIGIN}/panel/auth/callback?code=${gh.validCode}&state=${url.searchParams.get("state")}`;
  }
  const cookies = res.headers.getSetCookie();
  if (cookies.length > 0) out["set-cookie"] = cookies.join("\n");
  if (res.status >= 300 && res.status < 400 && out["location"]) {
    // Chromium sends the hop after a fulfilled redirect to the real network, bypassing routes. A
    // refresh page makes the browser issue it as a new, routed navigation instead.
    const target = new URL(out["location"], ORIGIN).href;
    delete out["location"];
    out["content-type"] = "text/html; charset=utf-8";
    out["cache-control"] = "no-store";
    await route.fulfill({
      status: 200,
      headers: out,
      body: `<!doctype html><meta http-equiv="refresh" content="0;url=${target.replace(/"/g, "%22")}">`,
    });
    return;
  }
  await route.fulfill({ status: res.status, headers: out, body: Buffer.from(await res.arrayBuffer()) });
}

async function newContext(b: Browser, options: Parameters<Browser["newContext"]>[0] = {}): Promise<BrowserContext> {
  const context = await b.newContext({ locale: "en-US", ...options });
  // Nothing leaves the machine: unknown hosts are refused (later routes take priority).
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await context.route(`${ORIGIN}/**`, forward);
  await context.route(/^https:\/\/avatars\.githubusercontent\.com\//, (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' }),
  );
  return context;
}

async function signIn(page: Page, signInLabel = "Sign in with GitHub"): Promise<void> {
  await page.goto(`${ORIGIN}/`);
  await page.getByRole("link", { name: signInLabel }).click();
  await page.waitForURL(`${ORIGIN}/`);
  await page.getByRole("heading", { name: "stock" }).waitFor();
}

const main = () => gh.branches["main"]?.["flags/stock.yaml"] as string;
const dialog = (page: Page) => page.getByRole("dialog");
async function openMenuItem(page: Page, flag: string, item: string): Promise<void> {
  await page.getByRole("button", { name: `Actions for ${flag}` }).click();
  await page.getByRole("menuitem", { name: item }).click();
}
async function openChange(page: Page, name: string): Promise<void> {
  await page.getByRole("switch", { name }).click();
  await dialog(page).waitFor();
}

describe.skipIf(!browser)("panel in a browser", () => {
  let context: BrowserContext;
  let page: Page;
  const consoleErrors: string[] = [];

  beforeAll(async () => {
    gh = new GithubMock();
    gh.branches["main"] = { "flags/stock.yaml": STOCK };
    worker = createSwitchWorker(SNAPSHOT, { instance: INSTANCE, fetch: gh.fetch });
    context = await newContext(browser as Browser);
    page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text());
    });
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
  });
  afterEach(async (ctx) => {
    if (ctx.task.result?.state === "fail" && process.env["SWITCH_PANEL_DEBUG"]) {
      console.log("DEBUG", ctx.task.name, "\n", (await page.locator("body").innerText()).slice(0, 1500), "\ndialogs:", await page.locator("dialog[open]").count());
    }
  });
  afterAll(async () => {
    await context?.close();
  });

  it("signs in through the fake OAuth endpoint and lists the flags", async () => {
    await page.goto(`${ORIGIN}/`);
    await page.getByRole("link", { name: "Sign in with GitHub" }).waitFor();
    expect(await page.title()).toBe("Switch");
    await signIn(page);
    await page.getByText("opening_csv").first().waitFor();
    expect(await page.getByRole("switch").count()).toBe(6);
    expect(await page.locator("html").getAttribute("lang")).toBe("en");
  });

  it("toggles a flag in a direct environment", async () => {
    await openChange(page, "new_scanner / dev: Off");
    await dialog(page).getByRole("button", { name: "Commit to main" }).click();
    await page.getByRole("status").getByText(/Waiting for the deploy|Deploying|Committed/).first().waitFor();
    expect(main()).toMatch(/new_scanner:[\s\S]*?dev: \{ enabled: true/);
    await page.getByRole("switch", { name: "new_scanner / dev: On" }).waitFor();
    expect(gh.pulls).toHaveLength(0);
  });

  it("opens a pull request for a change in a pull request environment", async () => {
    await page.getByRole("button", { name: "Change new_scanner / prod" }).click();
    await dialog(page).waitFor();
    await dialog(page).getByRole("radio", { name: "On" }).check();
    expect(await dialog(page).getByRole("group", { name: "How to apply this change" }).getByRole("radio").count()).toBe(1);
    await dialog(page).getByRole("button", { name: "Open pull request" }).click();
    await page.getByText("Pull request #").first().waitFor();
    expect(gh.pulls).toHaveLength(1);
    expect(main()).toMatch(/new_scanner:[\s\S]*?prod: \{ enabled: false/);
  });

  it("turns a flag off directly with emergency off", async () => {
    await openChange(page, "opening_csv / prod: On"); // the switch opens the dialog already set to "off"
    const emergency = dialog(page).getByRole("radio", { name: /Emergency off/ });
    await emergency.check();
    await dialog(page).getByRole("button", { name: "Turn off now" }).click();
    await page.getByRole("switch", { name: "opening_csv / prod: Off" }).waitFor();
    expect(main()).toMatch(/opening_csv:[\s\S]*?prod: \{ enabled: false/);
  });

  it("reloads and explains a conflict when the file changed underneath", async () => {
    await openChange(page, "opening_csv / dev: On");
    gh.branches["main"]!["flags/stock.yaml"] = main().replace('"Scanner v2"', '"Scanner v2 (edited elsewhere)"');
    await dialog(page).getByRole("button", { name: "Commit to main" }).click();
    await page.getByText(/changed since you opened the page/).waitFor();
    await page.getByText("Scanner v2 (edited elsewhere)").waitFor();
    expect(main()).toMatch(/opening_csv:[\s\S]*?dev: \{ enabled: true/);
  });

  it("blocks deleting a flag that is on", async () => {
    await openMenuItem(page, "new_scanner", "Delete"); // new_scanner is on in dev
    await dialog(page).waitFor();
    await dialog(page).getByRole("alert").getByText(/is on in/).waitFor();
    expect(await dialog(page).getByRole("button", { name: "Delete flag" }).isDisabled()).toBe(true);
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await dialog(page).waitFor({ state: "detached" });
  });

  it("deletes a flag only after its name is typed", async () => {
    await openMenuItem(page, "old_flag", "Delete");
    const confirm = dialog(page).getByRole("button", { name: "Delete flag" });
    expect(await confirm.isDisabled()).toBe(true);
    await dialog(page).getByLabel("Type old_flag to confirm").fill("old_fla");
    expect(await confirm.isDisabled()).toBe(true);
    await dialog(page).getByLabel("Type old_flag to confirm").fill("old_flag");
    expect(await confirm.isDisabled()).toBe(false);
    await confirm.click();
    await dialog(page).waitFor({ state: "detached" });
    // The file has a pull request environment, so a deletion goes through a pull request.
    await page.getByText("Pull request #2 opened.").waitFor();
    expect(gh.pulls).toHaveLength(2);
    expect(main()).toContain("old_flag:");
  });

  it("creates a flag", async () => {
    await page.getByRole("button", { name: "New flag" }).click();
    await dialog(page).getByLabel("Name").fill("fresh_flag");
    await dialog(page).getByLabel("Description").fill("A fresh flag");
    await dialog(page).getByRole("button", { name: "Create flag" }).click();
    await dialog(page).waitFor({ state: "detached" });
    await page.getByText("Pull request #3 opened.").waitFor();
    expect(gh.pulls).toHaveLength(3);
  });

  it("switches the language and remembers it", async () => {
    await page.getByLabel("Language").selectOption("pt");
    await page.getByRole("button", { name: "Sair" }).waitFor();
    expect(await page.locator("html").getAttribute("lang")).toBe("pt");
    await page.reload();
    await page.getByRole("button", { name: "Sair" }).waitFor();
    await page.getByLabel("Idioma").selectOption("en");
    await page.getByRole("button", { name: "Sign out" }).waitFor();
  });

  it("signs out", async () => {
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("link", { name: "Sign in with GitHub" }).waitFor();
    await page.reload();
    await page.getByRole("link", { name: "Sign in with GitHub" }).waitFor();
    expect(gh.revoked.length + gh.calls.length).toBeGreaterThan(0);
  });

  it("raised no console errors or CSP violations", () => {
    // The 401 of the session probe before sign-in and the 409 of the conflict step are expected; anything else (CSP included) is not.
    expect(consoleErrors.filter((e) => !/status of 40[19]/.test(e))).toEqual([]);
  });
});

const SCHEMES = ["light", "dark"] as const;
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

function freshWorker(): void {
  gh = new GithubMock();
  gh.branches["main"] = { "flags/stock.yaml": STOCK };
  worker = createSwitchWorker(SNAPSHOT, { instance: INSTANCE, fetch: gh.fetch });
}
/** Two open panel pull requests changing prod, the second one conflicting with main. */
function seedPulls(): void {
  const base = gh.heads["main"] as string;
  gh.snapshots[base] = { ...(gh.branches["main"] as Record<string, string>) };
  for (const [n, mergeable] of [[1, true], [2, false]] as const) {
    const branch = `switch/ana/${n}`;
    const sha = String(n).repeat(40);
    gh.heads[branch] = sha;
    gh.branches[branch] = { "flags/stock.yaml": STOCK.replace("prod: { enabled: true }", "prod: { enabled: false }") };
    gh.snapshots[sha] = { ...(gh.branches[branch] as Record<string, string>) };
    gh.forks[branch] = base;
    gh.pulls.push({ number: n, title: "flags: set stock/prod/opening_csv enabled=false", head: branch, base: "main", labels: ["switch"], author: "ana", mergeable });
  }
}
async function axeViolations(page: Page): Promise<string[]> {
  // `evaluate` is not subject to the page CSP, so the strict policy stays on during the audit.
  await page.evaluate(axeSource);
  const found = (await page.evaluate(
    "axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(v => v.id + ': ' + v.nodes.map(n => n.html.slice(0, 100) + ' ' + (n.any[0] ? n.any[0].message : '')).join(' | ')))",
  )) as string[];
  return found;
}

describe.skipIf(!browser)("panel accessibility", () => {
  for (const scheme of SCHEMES) {
    it(`has no WCAG A/AA violations in the ${scheme} theme (list and dialogs)`, async () => {
      freshWorker();
      const context = await newContext(browser as Browser, { colorScheme: scheme, viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await signIn(page);
      expect(await axeViolations(page)).toEqual([]);
      await page.getByRole("button", { name: "Change new_scanner / dev" }).click();
      await dialog(page).waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
      await openMenuItem(page, "new_scanner", "Delete");
      await dialog(page).waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await context.close();
    });
  }
});

describe.skipIf(!browser)("panel pull request actions", () => {
  for (const scheme of SCHEMES) {
    it(`has no WCAG A/AA violations in the ${scheme} theme (pull request list and confirmations)`, async () => {
      freshWorker();
      seedPulls();
      const context = await newContext(browser as Browser, { colorScheme: scheme, viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      await signIn(page);
      await page.getByText("Conflicts with main").waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await page.getByRole("button", { name: "Accept" }).first().click();
      await dialog(page).getByText("This affects production").waitFor();
      expect(await dialog(page).textContent()).toContain("It changes the flags in: prod.");
      // The confirm button leaves its disabled state once the preview arrives; let its colour transition end.
      await page.waitForTimeout(500);
      expect(await axeViolations(page)).toEqual([]);
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
      await page.getByRole("button", { name: "Discard" }).first().click();
      await dialog(page).getByText("It would have changed the flags in").waitFor();
      await page.waitForTimeout(500);
      expect(await axeViolations(page)).toEqual([]);
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
      await page.getByRole("button", { name: "Update with main" }).click();
      await dialog(page).getByText("Update pull request #2 with main").waitFor();
      await page.waitForTimeout(500);
      expect(await axeViolations(page)).toEqual([]);
      await context.close();
    });
  }
  it("accepts a pull request from the page and follows the commit", async () => {
    freshWorker();
    seedPulls();
    const context = await newContext(browser as Browser, { viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
      page.setDefaultTimeout(8000);
    await signIn(page);
    await page.getByRole("button", { name: "Accept" }).first().click();
    await dialog(page).getByRole("button", { name: "Accept and merge" }).click();
    await page.getByText(/Committed [0-9a-f]{7}\./).waitFor();
    expect(gh.pulls[0]?.merged).toBe(true);
    expect(gh.branches["main"]?.["flags/stock.yaml"]).toContain("prod: { enabled: false }");
    await context.close();
  });
});

describe.skipIf(!browser || !shots)("panel screenshots", () => {
  const labels = {
    en: { signIn: "Sign in with GitHub", change: "Change new_scanner / dev" },
    pt: { signIn: "Entrar com o GitHub", change: "Alterar new_scanner / dev" },
    es: { signIn: "Iniciar sesión con GitHub", change: "Cambiar new_scanner / dev" },
  } as const;
  for (const scheme of SCHEMES) {
    for (const [locale, text] of Object.entries(labels)) {
      it(`captures ${locale} ${scheme}`, async () => {
        mkdirSync(shots as string, { recursive: true });
        freshWorker();
        const context = await newContext(browser as Browser, {
          locale,
          colorScheme: scheme,
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
        });
        const page = await context.newPage();
        await signIn(page, text.signIn);
        await page.screenshot({ path: `${shots}/list-${locale}-${scheme}.png` });
        await page.getByRole("button", { name: text.change }).click();
        await dialog(page).waitFor();
        await page.screenshot({ path: `${shots}/confirm-${locale}-${scheme}.png` });
        await context.close();
      });
    }
  }
});

const WIDTHS = [375, 768, 1280] as const;
const SHOTS_STOCK = `project: stock
environments: [dev, prod]
flags:
  opening_csv:
    description: "Export the opening stock as CSV"
    dev: { enabled: true }
    prod: { enabled: true, rollout: 100 }
  new_scanner:
    description: "Barcode scanner v2, rolled out gradually to the stores"
    dev: { enabled: true }
    prod: { enabled: true, rollout: 25, allow: [store_12, store_40], deny: [store_7] }
  old_flag:
    description: "To be removed"
    dev: { enabled: false }
    prod: { enabled: false }
`;
const SHOTS_BILLING = `project: billing
environments: [dev, prod]
flags:
  invoice_pdf:
    description: "Render invoices as PDF"
    dev: { enabled: true }
    prod: { enabled: false }
`;

describe.skipIf(!browser || !shots)("panel screenshots by width", () => {
  for (const scheme of SCHEMES) {
    for (const width of WIDTHS) {
      it(`captures ${width}px ${scheme}`, async () => {
        mkdirSync(shots as string, { recursive: true });
        freshWorker();
        gh.branches["main"] = { "flags/stock.yaml": SHOTS_STOCK, "flags/billing.yaml": SHOTS_BILLING };
        const context = await newContext(browser as Browser, {
          colorScheme: scheme,
          viewport: { width, height: width < 700 ? 800 : 900 },
          deviceScaleFactor: 1,
          isMobile: width < 700,
          hasTouch: width < 700,
        });
        const page = await context.newPage();
        const name = (what: string) => `${shots}/${what}-${width}-${scheme}.png`;
        await page.goto(`${ORIGIN}/`);
        await page.getByRole("link", { name: "Sign in with GitHub" }).waitFor();
        await page.screenshot({ path: name("signin") });
        await page.getByRole("link", { name: "Sign in with GitHub" }).click();
        await page.waitForURL(`${ORIGIN}/`);
        await page.getByRole("heading", { name: "stock" }).waitFor();
        await page.screenshot({ path: name("list"), fullPage: true });
        await page.getByRole("button", { name: "Actions for new_scanner" }).click();
        await page.screenshot({ path: name("menu") });
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Change new_scanner / prod" }).click();
        await dialog(page).waitFor();
        await dialog(page).getByRole("radio", { name: "Off" }).check();
        await page.screenshot({ path: name("change-pr") });
        await dialog(page).getByRole("button", { name: "Cancel" }).click();
        await openChange(page, "new_scanner / dev: On");
        await page.screenshot({ path: name("change") });
        await dialog(page).getByRole("button", { name: "Commit to main" }).click();
        await page.getByRole("status").getByText(/Waiting for the deploy|Deploying/).first().waitFor();
        await page.screenshot({ path: name("status") });
        await page.getByLabel("Search flags").fill("scanner");
        await page.screenshot({ path: name("search") });
        await context.close();
      });
    }
  }
});

const LIFECYCLE = `project: stock
environments: [dev, prod]
segments:
  beta_testers:
    description: "Pilot stores"
    keys: [k_9f2a, k_77c1]
  unused_one:
    description: "Nobody"
    keys: [k_1]
flags:
  opening_csv:
    description: "Export the opening stock as CSV"
    lifetime: temporary
    expires: 2020-01-31
    dev: { enabled: true }
    prod: { enabled: true, rollout: 10, allow: ["@beta_testers", k_aa01] }
  kill_switch:
    description: "Stops everything"
    lifetime: permanent
    dev: { enabled: true }
    prod: { enabled: true }
  new_scanner:
    description: "Scanner v2"
    dev: { enabled: true, rollout: 40 }
    prod: { enabled: false }
`;

describe.skipIf(!browser)("panel lifecycle and segments", () => {
  for (const scheme of SCHEMES) {
    it(`shows badges, filters and segments, edits lifecycle, and passes axe in the ${scheme} theme`, async () => {
      freshWorker();
      gh.branches["main"] = { "flags/stock.yaml": LIFECYCLE };
      const context = await newContext(browser as Browser, { colorScheme: scheme, viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await signIn(page);
      await page.getByText("Temporary until 2020-01-31").waitFor();
      expect(await page.locator('[data-finding="expired"]').count()).toBe(1);
      expect(await page.getByText("Permanent", { exact: true }).count()).toBe(1);
      await page.getByText("@beta_testers").first().waitFor();
      expect(await page.getByText("not used").count()).toBe(1);
      expect(await axeViolations(page)).toEqual([]);
      await page.getByRole("button", { name: "Expired" }).click();
      expect(await page.locator(".sw-flag__name").allTextContents()).toEqual(["opening_csv"]);
      await page.getByRole("button", { name: "Expired" }).click();
      // Edit: change the expiry and see the pull request keep the segment and its reference.
      await openMenuItem(page, "opening_csv", "Edit flag");
      await dialog(page).getByLabel("Expires on").fill("2031-02-28");
      await dialog(page).locator("button[type=submit]:not([disabled])").waitFor();
      await page.waitForTimeout(400); // the button fades in when it becomes enabled
      expect(await axeViolations(page)).toEqual([]);
      await dialog(page).getByRole("button", { name: "Save" }).click();
      await dialog(page).waitFor({ state: "detached" });
      await page.getByText(/Pull request #1 opened|Committed/).first().waitFor();
      const written = gh.branches[gh.pulls[0]?.head as string]?.["flags/stock.yaml"] as string;
      expect(written).toBe(LIFECYCLE.replace("expires: 2020-01-31", "expires: 2031-02-28"));
      // Create: the lifetime select reveals the date field.
      await page.getByRole("button", { name: "New flag" }).click();
      await dialog(page).getByLabel("Lifetime").selectOption("temporary");
      await dialog(page).getByLabel("Expires on").waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await context.close();
    });
  }
});

describe.skipIf(!browser)("panel row layout", () => {
  it("centres the flag actions button on the environment cells at desktop width, with and without chips", async () => {
    freshWorker();
    gh.branches["main"] = { "flags/stock.yaml": LIFECYCLE };
    const context = await newContext(browser as Browser, { viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await signIn(page);
    await page.getByText("@beta_testers").first().waitFor();
    const rows = page.locator(".sw-flag");
    expect(await rows.count()).toBe(3);
    let withChips = 0;
    for (let i = 0; i < 3; i++) {
      const row = rows.nth(i);
      if ((await row.locator(".sw-env__meta").count()) > 0) withChips++;
      const menu = (await row.locator(".sw-flag__menu .sw-iconbtn").boundingBox())!;
      const cell = (await row.locator(".sw-env").first().boundingBox())!;
      expect(Math.abs(menu.y + menu.height / 2 - (cell.y + cell.height / 2))).toBeLessThanOrEqual(1);
    }
    expect(withChips).toBe(1);
    await context.close();
  });
});

const MULTIVARIATE = `project: stock
environments: [dev, prod]
flags:
  checkout_layout:
    description: "Layout of the checkout"
    type: string
    variants:
      compact: "v2"
      control: "v1"
    off: control
    dev: { enabled: true, serve: compact }
    prod: { enabled: false, serve: control }
  scanner_settings:
    description: "Scanner settings"
    type: json
    variants:
      basic: { retries: 1 }
      full: [1, 2]
    off: basic
    dev: { enabled: true, serve: full }
    prod: { enabled: false, serve: basic }
`;

describe.skipIf(!browser)("panel with multivariate flags", () => {
  async function open(scheme: "light" | "dark" = "light", viewport = { width: 1280, height: 900 }) {
    freshWorker();
    gh.branches["main"] = { "flags/stock.yaml": MULTIVARIATE };
    const context = await newContext(browser as Browser, { colorScheme: scheme, viewport });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await signIn(page);
    return { context, page };
  }

  it("lists the variants, switches a serve to a split and back, and edits the targets", async () => {
    const { context, page } = await open();
    await page.getByText('compact = "v2"').first().waitFor();
    expect(await page.getByText("JSON (read only)").count()).toBe(1);
    await page.getByRole("button", { name: /Change checkout_layout \/ dev/ }).click();
    await dialog(page).waitFor();
    await dialog(page).getByRole("radio", { name: "Split by percentage" }).check();
    await dialog(page).getByLabel("Share of compact").fill("25");
    await dialog(page).getByLabel("Share of control").fill("70");
    await dialog(page).getByText(/\(now 95\)/).waitFor();
    expect(await dialog(page).getByRole("button", { name: "Commit to main" }).isDisabled()).toBe(true);
    await dialog(page).getByLabel("Share of control").fill("75");
    await dialog(page).getByLabel("Keys that always get compact").fill("u1 u2");
    await dialog(page).getByRole("button", { name: "Commit to main" }).click();
    await dialog(page).waitFor({ state: "detached" });
    await page.getByText("compact 25% · control 75%").waitFor();
    expect(main()).toContain('dev: { enabled: true, split: { compact: 25, control: 75 }, targets: { compact: ["u1", "u2"] } }');
    expect(await page.getByText("2 targeted").count()).toBe(1);
    // Back to a serve; the targets stay.
    await page.getByRole("button", { name: /Change checkout_layout \/ dev/ }).click();
    await dialog(page).getByRole("radio", { name: "One variant" }).check();
    await dialog(page).getByLabel("Variant served").selectOption("control");
    await dialog(page).getByRole("button", { name: "Commit to main" }).click();
    await dialog(page).waitFor({ state: "detached" });
    await page.getByRole("button", { name: /Change checkout_layout \/ dev \(control\)/ }).waitFor();
    expect(main()).toContain('dev: { enabled: true, serve: control, targets: { compact: ["u1", "u2"] } }');
    // The JSON flag keeps its values untouched.
    expect(main()).toContain("basic: { retries: 1 }");
    await context.close();
  });

  it("creates a string flag", async () => {
    const { context, page } = await open();
    await page.getByRole("button", { name: "New flag" }).first().click();
    await dialog(page).getByLabel("Name").fill("banner_text");
    await dialog(page).getByLabel("Description").fill("Banner text");
    await dialog(page).getByLabel("Type").selectOption("string");
    await dialog(page).getByLabel("Variant 1: name").fill("hello");
    await dialog(page).getByLabel("Variant 1: value").fill("Hello!");
    await dialog(page).getByLabel("Variant 2: name").fill("bye");
    await dialog(page).getByLabel("Variant 2: value").fill("Bye!");
    await dialog(page).getByRole("button", { name: "Create flag" }).click();
    await dialog(page).waitFor({ state: "detached" });
    await page.getByText("Pull request #1 opened.").waitFor();
    const branch = Object.keys(gh.branches).find((b) => b !== "main") as string;
    const text = gh.branches[branch]?.["flags/stock.yaml"] as string;
    expect(text).toContain('banner_text:\n    description: "Banner text"\n    type: string\n    variants:\n      hello: "Hello!"\n      bye: "Bye!"\n    off: hello');
    expect(text).toContain("dev: { enabled: false, serve: hello }");
    await context.close();
  });

  for (const scheme of SCHEMES) {
    it(`has no WCAG A/AA violations in the ${scheme} theme (list, change dialog, create dialog)`, async () => {
      const { context, page } = await open(scheme, { width: 390, height: 844 });
      await page.getByText('compact = "v2"').first().waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await page.getByRole("button", { name: /Change checkout_layout \/ dev/ }).click();
      await dialog(page).waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await dialog(page).getByRole("radio", { name: "Split by percentage" }).check();
      await dialog(page).getByLabel("Share of compact").fill("10");
      await dialog(page).getByText(/\(now/).waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
      await page.getByRole("button", { name: "New flag" }).first().click();
      await dialog(page).getByLabel("Type").selectOption("number");
      await dialog(page).getByLabel("Name", { exact: true }).fill("x");
      await dialog(page).getByRole("button", { name: "Create flag" }).click();
      await dialog(page).getByText(/Give 2 to 20 variants/).waitFor();
      expect(await axeViolations(page)).toEqual([]);
      await context.close();
    });
  }
});
