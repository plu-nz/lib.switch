import type { SwitchEnv, SwitchWorker } from "../../contract.js";
import { errorResponse, safePath } from "../../server/http.js";
import { createSwitchApp, parseSnapshot, type PanelOptions } from "../../server/index.js";

export { parseSnapshot };
export type { PanelAsset, PanelAssets, PanelOptions } from "../../server/index.js";
export type { Snapshot, SwitchEnv, SwitchWorker } from "../../contract.js";

/**
 * Builds the Switch Worker for a compiled snapshot (validated at runtime; throws on invalid
 * input). Tokens are verified against the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values)
 * of the Worker env. The Worker never logs and never reads anything but the three request headers.
 * With `panel` (the instance data from `.switch/instance.json`, plus the built single-page app as
 * `assets`) it also serves the panel; the panel secrets are read from the same Worker env.
 */
export function createSwitchWorker(input: unknown, panel?: PanelOptions): SwitchWorker {
  const app = createSwitchApp(input, {
    secret: (name, c) => (c.env as SwitchEnv | undefined)?.[name],
    ...(panel ? { panel } : {}),
  });
  return {
    async fetch(request, env) {
      try {
        return await app.fetch(request, env ?? {});
      } catch {
        return errorResponse("internal", safePath(request));
      }
    },
  };
}
