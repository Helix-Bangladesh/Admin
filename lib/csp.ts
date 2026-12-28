/**
 * P1.4 Block C — the admin panel's Content Security Policy, as data.
 *
 * This module is deliberately **import-free and side-effect-free**:
 *
 *   - `scripts/verify-headers.ts` imports it under Node's type stripping, so it
 *     can hold no `next/*` import (and no `process.env` read — every input is an
 *     argument, which is what makes `buildCsp` testable and "pure"),
 *   - `middleware.ts` imports it on the Edge runtime.
 *
 * The policy ships as `Content-Security-Policy-Report-Only` for a 7-day
 * observation window; see `middleware.ts` for the wiring.
 *
 * The admin policy is deliberately looser than the storefront's in exactly one
 * place — `img-src` — and the report records why: every image on these screens
 * is an operator-supplied URL, so there is no host list to enumerate.
 */

/** The header Next.js reads a nonce from, on the *request*. */
export const CSP_HEADER = "Content-Security-Policy";

/** The header this block actually ships, on the *response*. */
export const CSP_REPORT_ONLY_HEADER = "Content-Security-Policy-Report-Only";

/**
 * Cloudflare Turnstile — the bot-protection widget mounted once in the root
 * layout (`components/bot-protection.tsx`).
 *
 * `@marsidev/react-turnstile` injects `…/turnstile/v0/api.js` and renders the
 * challenge in an iframe on the same host, so the origin appears in `script-src`
 * (the injected loader), `frame-src` (the challenge iframe) and `connect-src`
 * (the library's readiness polling).
 */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/** 16 bytes of CSPRNG output, base64 — 128 bits, standard `nonce-value` grammar. */
const NONCE_BYTES = 16;

export interface CspOptions {
  /** Origins the app may `fetch`/XHR (the API, plus whatever else is needed). */
  connectOrigins?: readonly string[];
  /**
   * Development only. webpack/Turbopack's `eval`-based source maps are a script
   * source, so without this every dev page reports an `unsafe-eval` violation
   * that production would never have.
   */
  allowEval?: boolean;
  /**
   * Development only. Next's dev server injects un-nonced `<style>` tags for
   * HMR, and `'unsafe-inline'` is *ignored* whenever a nonce is present in the
   * same directive — so the dev policy drops the nonce from `style-src` rather
   * than listing a directive that would do nothing.
   */
  allowInlineStyles?: boolean;
  /** Production only: the panel is HTTPS-only, so plain-http subresources are a bug. */
  upgradeInsecureRequests?: boolean;
  /** Optional collector for the observation window. Omitted when not configured. */
  reportUri?: string;
}

/**
 * A fresh nonce per response.
 *
 * `crypto.getRandomValues` (Web Crypto) rather than `Math.random`: a guessable
 * nonce is the same as no nonce at all. Available on the Edge runtime and in
 * Node >= 19, which is what the harness runs on.
 */
export const createNonce = (): string => {
  const bytes = new Uint8Array(NONCE_BYTES);
  crypto.getRandomValues(bytes);

  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }

  return btoa(binary);
};

const unique = (values: readonly string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }

  return result;
};

/**
 * The policy string for one response.
 *
 * Pure: the same arguments always produce the same string, which is what lets
 * the harness assert both the production and the development shape without
 * touching `process.env`.
 */
export const buildCsp = (nonce: string, options: CspOptions = {}): string => {
  const {
    connectOrigins = [],
    allowEval = false,
    allowInlineStyles = false,
    upgradeInsecureRequests = false,
    reportUri,
  } = options;

  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    // Next bootstraps the app with inline scripts. They carry the nonce, so
    // `'strict-dynamic'` lets the chunks they inject load without listing every
    // build hash here.
    "'strict-dynamic'",
    ...(allowEval ? ["'unsafe-eval'"] : []),
    TURNSTILE_ORIGIN,
  ];

  const styleSrc = [
    "'self'",
    ...(allowInlineStyles ? ["'unsafe-inline'"] : [`'nonce-${nonce}'`]),
  ];

  const directives: string[] = [
    // Baseline for every fetch directive not named below.
    "default-src 'self'",
    // An injected `<base href>` would re-point every relative URL on the page.
    "base-uri 'self'",
    // No Flash/PDF/silverlight surface; also `default-src`'s job, made explicit.
    "object-src 'none'",
    // Modern clickjacking control. Duplicates the X-Frame-Options header in
    // `next.config.ts`, which is kept for pre-CSP browsers.
    "frame-ancestors 'none'",
    // A compromised login form must not be able to POST credentials off-site.
    "form-action 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `style-src ${styleSrc.join(" ")}`,
    // Geist is self-hosted by `next/font` at build time; `data:` covers the
    // occasional inlined face.
    "font-src 'self' data:",
    /*
     * `https:` rather than a host list, on purpose.
     *
     * Every image on these screens is operator- or customer-supplied and rendered
     * with a bare `<img>`: product imagery on ImageKit (`app/(admin)/products`,
     * `components/product-form.tsx`), campaign posters typed into
     * `components/campaign-form.tsx`, order thumbnails, and Google account
     * pictures in `admin-header.tsx`/`admin-sidebar.tsx`. Block A already forces
     * every *stored* URL to be `https://` or site-relative, so `https:` is the
     * same guarantee expressed as a policy — a host allowlist here would only
     * break the next time an operator pastes a new CDN.
     */
    "img-src 'self' data: blob: https:",
    `connect-src ${unique(["'self'", ...connectOrigins, TURNSTILE_ORIGIN]).join(" ")}`,
    // The only embed is the Turnstile challenge iframe (the panel has no Google
    // button). Pinned to that one origin rather than `'none'`.
    `frame-src ${TURNSTILE_ORIGIN}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    ...(upgradeInsecureRequests ? ["upgrade-insecure-requests"] : []),
    ...(reportUri ? [`report-uri ${reportUri}`] : []),
  ];

  return directives.join("; ");
};
