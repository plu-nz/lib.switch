// @vitest-environment happy-dom
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App.js";
import { setLocale } from "../src/i18n/index.js";
import { createStore } from "../src/store.js";
import { ApiError } from "../src/api.js";
import { apiError, fakeApi, makeState } from "./fixtures.js";

const tick = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 0));
    flush();
  }
};
let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const click = (el: Element) => (el as HTMLElement).click();
const button = (root: Element, name: string) =>
  [...root.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim().startsWith(name))!;
function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

async function mount(state = makeState()) {
  setLocale("en");
  const api = fakeApi(state);
  const store = createStore({ api, pollMs: 5 });
  const root = document.createElement("div");
  document.body.append(root);
  dispose = render(() => <App store={store} />, root);
  await store.init();
  await tick();
  return { root, api, store };
}

describe("App", () => {
  it("lists flags with a labelled switch per environment", async () => {
    const { root } = await mount();
    expect(root.textContent).toContain("checkout");
    const switches = root.querySelectorAll('[role="switch"]');
    expect(switches.length).toBe(4);
    for (const s of switches) expect(s.getAttribute("aria-label") ?? s.textContent).toBeTruthy();
  });
  it("shows no change-policy badge in the flag cells, only in the change dialog", async () => {
    const { root } = await mount();
    expect(root.querySelector(".sw-badge")).toBeNull();
    expect(root.querySelector(".sw-envs")?.textContent).not.toContain("Direct commit");
    expect(root.querySelector(".sw-envs")?.textContent).not.toContain("Pull request");
    click(root.querySelector('[role="switch"]') as Element);
    await tick();
    expect(root.querySelector("dialog .sw-badge")).not.toBeNull();
  });
  it("shows the pull requests", async () => {
    const { root } = await mount();
    expect(root.textContent).toContain("Enable x");
  });
  it("is read-only without push permission", async () => {
    const { root } = await mount(makeState({ canPush: false }));
    expect(root.querySelectorAll('[role="switch"]')).toHaveLength(0);
    expect(root.querySelector('[role="note"]')).not.toBeNull();
    expect(root.textContent).toContain("checkout");
  });
  it("narrows the list by search and offers to clear it", async () => {
    const { root } = await mount();
    const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    type(search, "bann");
    await tick();
    expect(root.querySelectorAll(".sw-flag__name")).toHaveLength(1);
    expect(root.querySelector(".sw-flag__name")?.textContent).toBe("banner");
    expect(root.querySelector(".sw-toolbar__count")?.textContent).toBe("1 flag");
    expect(root.querySelector(".sw-toolbar__count")?.getAttribute("aria-live")).toBe("polite");
    type(search, "zzz");
    await tick();
    expect(root.querySelector(".sw-flag__name")).toBeNull();
    expect(root.textContent).toContain("No flags match these filters.");
    click(button(root, "Clear filters"));
    await tick();
    expect(root.querySelectorAll(".sw-flag__name")).toHaveLength(2);
  });
  it("filters by On in prod and Partial rollout", async () => {
    const state = makeState();
    state.projects["shop"]!.flags["banner"]!.states["production"] = { enabled: true, rollout: 40 };
    const { root } = await mount(state);
    const chip = (name: string) => button(root, name);
    expect(chip("On in prod").getAttribute("aria-pressed")).toBe("false");
    click(chip("On in prod"));
    await tick();
    expect(chip("On in prod").getAttribute("aria-pressed")).toBe("true");
    expect([...root.querySelectorAll(".sw-flag__name")].map((e) => e.textContent)).toEqual(["banner"]);
    click(chip("Partial rollout"));
    await tick();
    expect([...root.querySelectorAll(".sw-flag__name")].map((e) => e.textContent)).toEqual(["banner"]);
    click(chip("On in prod"));
    await tick();
    expect(root.querySelectorAll(".sw-flag__name")).toHaveLength(1);
  });
  it("marks the serious environment and shows allow and deny chips with titles", async () => {
    const state = makeState();
    state.projects["shop"]!.flags["checkout"]!.states["production"] = { enabled: true, rollout: 50, allow: 2, deny: 1 };
    const { root } = await mount(state);
    expect(root.querySelectorAll('.sw-env[data-serious="true"]').length).toBe(2);
    const chips = [...root.querySelectorAll(".sw-chip")];
    expect(chips.map((c) => c.textContent)).toEqual(["2 allow", "1 deny"]);
    expect(chips[0]!.getAttribute("title")).toContain("always on");
  });
  it("opens the change dialog from the switch without changing anything", async () => {
    const { root, api } = await mount();
    click(root.querySelector('[role="switch"][aria-label="banner / staging: Off"]')!);
    await tick();
    const dialog = root.querySelector("dialog")!;
    expect(dialog.textContent).toContain("shop/staging/banner: Off 100% → On 100%");
    expect(api.changes).toHaveLength(0);
    expect(dialog.querySelector('input[type="radio"][name^="state-"]:checked')?.parentElement?.textContent).toContain("On");
  });
  it("keeps edit and delete in an accessible menu", async () => {
    const { root } = await mount();
    const trigger = root.querySelector<HTMLButtonElement>('button[aria-label="Actions for banner"]')!;
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(root.querySelector('[role="menu"]')).toBeNull();
    click(trigger);
    await tick();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const items = [...root.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent);
    expect(items).toEqual(["Edit description", "Delete"]);
    trigger.parentElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await tick();
    expect(root.querySelector('[role="menu"]')).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    click(trigger);
    await tick();
    click(root.querySelectorAll<HTMLElement>('[role="menuitem"]')[1]!);
    await tick();
    expect(root.querySelector("dialog")?.textContent).toContain("Delete banner");
    expect(root.querySelector('[role="menu"]')).toBeNull();
  });
  it("shows the revision shown and the live one, and tolerates a missing healthz", async () => {
    const { root } = await mount();
    const card = root.querySelector('section[aria-label="Revision"]')!;
    expect(card.textContent).toContain("Showing main at");
    expect(card.textContent).toContain("bbbbbbb");
    expect(card.textContent).toContain("(same as shown)");
    const api = fakeApi();
    api.next.health = async () => {
      throw apiError(0, "network");
    };
    const store = createStore({ api });
    const other = document.createElement("div");
    document.body.append(other);
    const stop = render(() => <App store={store} />, other);
    await store.init();
    await tick();
    expect(other.querySelector('section[aria-label="Revision"]')?.textContent).toContain("Unavailable");
    stop();
  });
  it("follows a direct change with a Commit, Deploy, Live stepper in a status region", async () => {
    const { root, api } = await mount();
    expect(root.querySelector('[role="status"][aria-live="polite"]')).not.toBeNull();
    click(root.querySelector('[role="switch"][aria-label="banner / staging: Off"]')!);
    await tick();
    root.querySelector("dialog form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await tick();
    await tick();
    expect(api.changes).toHaveLength(1);
    const steps = [...root.querySelectorAll(".sw-step")].map((s) => [s.querySelector(".sw-step__label")?.textContent?.trim(), s.getAttribute("data-state")]);
    expect(steps.map((s) => s[0]?.replace(/\s*\(.*\)$/, ""))).toEqual(["Commit", "Deploy", "Live"]);
    expect(root.querySelector(".sw-statuscard")?.textContent).toMatch(/Committed|Live|Waiting/);
    click(button(root, "Dismiss"));
    await tick();
    expect(root.querySelector(".sw-statuscard")).toBeNull();
  });
  it("shows a pull request status without a stepper, with its link", async () => {
    const { root, api } = await mount();
    api.next.change = async () => ({
      route: "pull_request",
      file: "flags/shop.yaml",
      sha: "f2",
      commit: { sha: "c".repeat(40), url: "u" },
      pullRequest: { number: 12, url: "https://github.com/a/b/pull/12", branch: "switch/x" },
    });
    click(root.querySelector('button[aria-label^="Change checkout / production"]')!);
    await tick();
    click(root.querySelector('dialog input[type="radio"][name^="state-"]:not(:checked)')!);
    await tick();
    root.querySelector("dialog form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await tick();
    await tick();
    const card = root.querySelector(".sw-statuscard")!;
    expect(card.textContent).toContain("Pull request #12 opened.");
    expect(card.querySelector(".sw-steps")).toBeNull();
    expect(card.querySelector('a[href="https://github.com/a/b/pull/12"]')).not.toBeNull();
  });
  it("offers Accept and Discard on open pull requests, and only to people who can push", async () => {
    const { root } = await mount();
    const group = root.querySelector('.sw-pr__actions[role="group"]')!;
    expect(group.getAttribute("aria-label")).toBe("Actions for pull request #7");
    expect([...group.querySelectorAll("button")].map((b) => b.textContent?.trim())).toEqual(["Accept", "Discard"]);
    dispose?.();
    document.body.innerHTML = "";
    const ro = await mount(makeState({ canPush: false }));
    expect(ro.root.querySelector(".sw-pr__actions")).toBeNull();
  });
  it("confirms an accept naming the environment, warns about production, and merges with the head the user saw", async () => {
    const { root, api } = await mount();
    click(button(root, "Accept"));
    await tick();
    const dialog = root.querySelector("dialog")!;
    expect(dialog.textContent).toContain("Accept pull request #7");
    expect(dialog.textContent).toContain("Enable x");
    expect(dialog.textContent).toContain("production");
    expect(dialog.textContent).toContain("This affects production");
    expect(api.pullActions).toEqual([]);
    click(button(dialog as unknown as Element, "Accept and merge"));
    await tick();
    expect(api.pullActions).toEqual([{ action: "merge", number: 7, sha: "c".repeat(40) }]);
    expect(root.querySelector(".sw-statuscard")?.textContent).toContain("Committed aaaaaaa");
    expect(root.querySelector("dialog")).toBeNull();
  });
  it("discards after a confirmation and shows no deploy steps", async () => {
    const { root, api } = await mount();
    click(button(root, "Discard"));
    await tick();
    const dialog = root.querySelector("dialog")!;
    expect(dialog.textContent).toContain("Discard pull request #7");
    expect(dialog.textContent).not.toContain("This affects production");
    click(button(dialog as unknown as Element, "Discard pull request"));
    await tick();
    expect(api.pullActions).toEqual([{ action: "close", number: 7, sha: "c".repeat(40) }]);
    expect(root.querySelector(".sw-statuscard")?.textContent).toContain("Pull request #7 discarded.");
    expect(root.querySelector(".sw-steps")).toBeNull();
  });
  it("marks a conflicting pull request and offers to update it", async () => {
    const state = makeState();
    state.pullRequests[0]!.conflicting = true;
    const { root, api } = await mount(state);
    expect(root.querySelector(".sw-pr__conflict")?.textContent).toContain("Conflicts with main");
    click(button(root, "Update with main"));
    await tick();
    click(button(root.querySelector("dialog") as unknown as Element, "Update branch"));
    await tick();
    expect(api.pullActions).toEqual([{ action: "update", number: 7, sha: "c".repeat(40) }]);
    expect(root.querySelector(".sw-statuscard")?.textContent).toContain("updated with main");
  });
  it("shows the reason of a real conflict and how to continue", async () => {
    const { root, api } = await mount();
    api.next.pullAction = async () => {
      throw new ApiError(409, "conflict", ['"checkout" in production changed on main (rollout)']);
    };
    click(button(root, "Accept"));
    await tick();
    click(button(root.querySelector("dialog") as unknown as Element, "Accept and merge"));
    await tick();
    expect(root.textContent).toContain('"checkout" in production changed on main');
    expect(root.textContent).toContain("Discard it and make the change again.");
  });
  it("says approval has to happen on GitHub when main is protected", async () => {
    const { root, api } = await mount();
    api.next.pullAction = async () => {
      throw apiError(409, "branch_protected");
    };
    click(button(root, "Accept"));
    await tick();
    click(button(root.querySelector("dialog") as unknown as Element, "Accept and merge"));
    await tick();
    expect(root.textContent).toContain("Approve and merge it on GitHub.");
  });
  it("shows the sign-in link when signed out", async () => {
    setLocale("en");
    const api = fakeApi();
    api.next.session = async () => {
      throw apiError(401, "unauthorized");
    };
    const store = createStore({ api });
    const root = document.createElement("div");
    document.body.append(root);
    dispose = render(() => <App store={store} />, root);
    await store.init();
    await tick();
    expect(root.querySelector('a[href="/panel/auth/login"]')).not.toBeNull();
  });
});
