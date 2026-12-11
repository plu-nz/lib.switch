import type { PanelErrorCode } from "../../contract.js";
/** A failed panel request; the router turns it into a JSON error response. */
export class PanelFailure extends Error {
  constructor(
    readonly code: PanelErrorCode,
    readonly problems?: string[],
    readonly fallback?: "pull_request",
  ) {
    super(code);
  }
}
