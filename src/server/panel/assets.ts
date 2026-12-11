/** The panel's static files and the headers every panel response carries. */
import { PANEL_ASSETS_PREFIX } from "../../contract.js";
export interface PanelAsset {
  body: string | Uint8Array;
  contentType: string;
}
/** Request path to file: `"/"` is the single-page app, `"/panel/assets/<file>"` its assets. */
export type PanelAssets = Record<string, PanelAsset>;
/** Shown until the built single-page app is passed as `assets`. Has no scripts. */
export const PLACEHOLDER_ASSETS: PanelAssets = {
  "/": {
    contentType: "text/html; charset=utf-8",
    body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Switch</title></head><body><main><h1>Switch</h1><p>The panel is not installed in this build.</p></main></body></html>',
  },
};
/** Strict Content Security Policy of the panel: same-origin only, no inline scripts, no framing. */
export const PANEL_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://avatars.githubusercontent.com data:; " +
  "connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
/** Headers for every panel response (HTML, assets, JSON, redirects). */
export function panelHeaders(cacheControl: string): Headers {
  return new Headers({
    "Cache-Control": cacheControl,
    "Content-Security-Policy": PANEL_CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  });
}
/** Assets under /panel/assets/ carry hashed names and may be cached for a long time; the page may not. */
export function assetCacheControl(path: string): string {
  return path.startsWith(PANEL_ASSETS_PREFIX) ? "public, max-age=31536000, immutable" : "no-store";
}
