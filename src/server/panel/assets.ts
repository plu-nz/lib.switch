/** The panel's static files and the headers every panel response carries. */
import { PANEL_ASSETS_PREFIX } from "../../contract.js";
export interface PanelAsset {
  body: string | Uint8Array;
  contentType: string;
}
/** Request path to file: `"/"` is the single-page app, `"/panel/assets/<file>"` its assets. */
export type PanelAssets = Record<string, PanelAsset>;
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
