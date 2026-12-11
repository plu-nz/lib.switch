// @vitest-environment happy-dom
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App.js";
import { setLocale } from "../src/i18n/index.js";
import { createStore } from "../src/store.js";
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
