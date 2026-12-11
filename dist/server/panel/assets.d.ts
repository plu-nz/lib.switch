export interface PanelAsset {
    body: string | Uint8Array;
    contentType: string;
}
/** Request path to file: `"/"` is the single-page app, `"/panel/assets/<file>"` its assets. */
export type PanelAssets = Record<string, PanelAsset>;
/** Shown until the built single-page app is passed as `assets`. Has no scripts. */
export declare const PLACEHOLDER_ASSETS: PanelAssets;
/** Strict Content Security Policy of the panel: same-origin only, no inline scripts, no framing. */
export declare const PANEL_CSP: string;
/** Headers for every panel response (HTML, assets, JSON, redirects). */
export declare function panelHeaders(cacheControl: string): Headers;
/** Assets under /panel/assets/ carry hashed names and may be cached for a long time; the page may not. */
export declare function assetCacheControl(path: string): string;
