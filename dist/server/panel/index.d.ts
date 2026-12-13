/**
 * The panel: single-page app assets, GitHub sign-in, and the panel API. Runtime-neutral (Fetch API
 * and WebCrypto only), never logs, and never touches `/v1/` or `/healthz`.
 */
import { type Snapshot } from "../../contract.js";
import { type PanelAssets } from "./assets.js";
import { type Fetch } from "./github.js";
export type { PanelAsset, PanelAssets } from "./assets.js";
/** Enables the panel on an app or Worker. */
export interface PanelOptions {
    /** Content of `.switch/instance.json`, written by `switch compile` (validated; throws when invalid). */
    instance: unknown;
    /** The built single-page app. Default: the embedded UI (ui-assets.generated.ts). An empty map serves no page at all. */
    assets?: PanelAssets;
    /** Transport for GitHub (REST and OAuth). Default: the global `fetch`. */
    fetch?: Fetch;
    /** Clock in epoch milliseconds. Default: `Date.now`. */
    now?: () => number;
    /** Pause between checks while GitHub computes whether a pull request merges. Default: `setTimeout`. */
    wait?: (ms: number) => Promise<void>;
    /** Endpoint overrides for GitHub Enterprise and tests. */
    githubApi?: string;
    githubWeb?: string;
}
export interface Panel {
    /** Answers any request whose path is `/` or starts with `/panel/`. */
    handle(request: Request, secret: (name: string) => string | undefined): Promise<Response>;
}
export declare function createPanel(snapshot: Snapshot, options: PanelOptions): Panel;
