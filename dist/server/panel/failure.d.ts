import type { PanelErrorCode } from "../../contract.js";
/** A failed panel request; the router turns it into a JSON error response. */
export declare class PanelFailure extends Error {
    readonly code: PanelErrorCode;
    readonly problems?: string[] | undefined;
    readonly fallback?: "pull_request" | undefined;
    constructor(code: PanelErrorCode, problems?: string[] | undefined, fallback?: "pull_request" | undefined);
}
