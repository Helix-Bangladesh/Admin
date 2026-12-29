import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

/**
 * P1.4 Block C — the static half of the admin panel's security headers.
 *
 * These four are the same for every request, so they live in the config and are
 * served by the platform. The CSP is NOT here: it carries a per-response nonce
 * and is set in `middleware.ts`.
 *
 * HSTS is left to the hosting provider until the production domain exists.
 */
const securityHeaders = [
  // Clickjacking. `frame-ancestors 'none'` in the CSP is the modern control;
  // this stays for pre-CSP browsers.
  { key: "X-Frame-Options", value: "DENY" },
  // Stops a browser from re-interpreting a declared content type (e.g. an
  // uploaded `.txt` that is really HTML).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Full URLs leak to third parties only for same-origin destinations.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The admin panel uses none of these. An empty allowlist is the "deny" the
  // spec has no keyword for.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: true,
  widenClientFileUpload: false,
});
