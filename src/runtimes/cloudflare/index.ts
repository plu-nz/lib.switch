import type { SwitchEnv, SwitchWorker } from "../../contract.js";
import { errorResponse, safePath } from "../../server/http.js";
import { createSwitchApp, parseSnapshot } from "../../server/index.js";

export { parseSnapshot };
export type { Snapshot, SwitchEnv, SwitchWorker } from "../../contract.js";

/**
 * Builds the Switch Worker for a compiled snapshot (validated at runtime; throws on invalid
 * input). Tokens are verified against the `SWITCH_TOKEN_<PROJECT>_<ENV>` secrets (hash values)
 * of the Worker env. The Worker never logs and never reads anything but the three request headers.
 */
export function createSwitchWorker(input: unknown): SwitchWorker {
  const app = createSwitchApp(input, {
    secret: (name, c) => (c.env as SwitchEnv | undefined)?.[name],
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
