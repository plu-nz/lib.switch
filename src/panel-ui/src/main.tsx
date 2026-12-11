import { render } from "@solidjs/web";
import "@plunz/storybook/styles.css";
import "./styles.css";
import { App } from "./App.js";
import { createApi } from "./api.js";
import { locale } from "./i18n/index.js";
import { createStore } from "./store.js";
const store = createStore({
  api: createApi(),
  authFailed: new URLSearchParams(location.search).get("auth") === "failed",
});
document.documentElement.lang = locale();
if (location.search) history.replaceState(null, "", location.pathname);
render(() => <App store={store} />, document.getElementById("root")!);
void store.init();
