/*
 * The Content-Security-Policy of every page (see proxy.ts, and
 * node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md).
 *
 * Scripts run only with this response's nonce, or when a script that had
 * it loads them ('strict-dynamic'): Next.js puts the nonce on its own
 * scripts, and the root layout passes it to the theme's inline script. An
 * injected <script> (cross-site scripting) has no nonce, so it does not run.
 *
 * Styles, images, fonts and connections are left open: Highcharts and the UI
 * library set inline styles, and the source map loads tiles and fonts from
 * its basemap servers.
 */

/** The request header that carries the nonce to the page's rendering. */
export const nonceHeader = "x-nonce";

/** A fresh, unguessable nonce for one response. */
export const createNonce = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));

/** The policy for one response, with its nonce. */
export const buildCsp = (nonce: string, isDev: boolean) =>
  [
    // React uses eval in development only, for its error overlay.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // The source map's tile worker (public/maplibre), and any it makes.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
