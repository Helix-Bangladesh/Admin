/**
 * P1.4 Block C — the admin panel's security headers and Content Security Policy.
 *
 * Run with: npm run verify:headers
 *
 * The policy is not a document, it is a program: `buildCsp(nonce, options)` in
 * `lib/csp.ts`. So this harness calls the real function and reads the real
 * `next.config.ts` / `middleware.ts` sources, rather than restating either.
 *
 * It covers:
 *
 *   A. `createNonce` — CSPRNG-backed (not `Math.random`), unique per response,
 *      and shaped like a legal `nonce-value`.
 *   B. the production policy: every directive, in order, with the nonce in the
 *      two places it belongs and `'unsafe-inline'` in none of them.
 *   C. the development policy, which differs on purpose (eval, inline styles,
 *      the local API, no `upgrade-insecure-requests`).
 *   D. `buildCsp` is pure, and the nonce is a required input.
 *   E. the static headers in `next.config.ts`, and that the CSP is NOT there.
 *   F. `middleware.ts` — Report-Only only, nonce forwarded on the request, and a
 *      matcher that skips static assets.
 *   G. the policy covers what this app actually renders, read from the sources
 *      that render it (the bare `<img>` tags, the API base URL).
 *   H. controls: the pre-Block-C configuration, and a policy with no nonce, must
 *      both fail the same rules the real one passes.
 *   I. cross-repo parity with `frontend` when it is checked out beside
 *      this repository.
 *
 * Node runs this file as TypeScript by stripping types, so it must stay erasable
 * (no enums, no namespaces, no parameter properties) and import with explicit
 * `.ts` extensions — Node does not rewrite them.
 *
 * Exits non-zero if any check fails.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CSP_HEADER,
  CSP_REPORT_ONLY_HEADER,
  TURNSTILE_ORIGIN,
  buildCsp,
  createNonce,
} from "../lib/csp.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = join(HERE, "..");

const CSP_MODULE_FILE = join(APP_ROOT, "lib", "csp.ts");
const MIDDLEWARE_FILE = join(APP_ROOT, "middleware.ts");
const NEXT_CONFIG_FILE = join(APP_ROOT, "next.config.ts");
const API_FILE = join(APP_ROOT, "lib", "api.ts");
const LAYOUT_FILE = join(APP_ROOT, "app", "layout.tsx");
const LOGIN_PAGE_FILE = join(APP_ROOT, "app", "(auth)", "login", "page.tsx");

const FRONTEND_ROOT = join(APP_ROOT, "..", "frontend");
const FRONTEND_CSP_MODULE_FILE = join(FRONTEND_ROOT, "src", "lib", "csp.ts");
const FRONTEND_NEXT_CONFIG_FILE = join(FRONTEND_ROOT, "next.config.mjs");

/** The same value `middleware.ts` falls back to (not `lib/api.ts`'s dev fallback). */
const PRODUCTION_API_ORIGIN = "https://api.toocki.example";
const DEVELOPMENT_API_ORIGIN = "http://localhost:5000";

const PRODUCTION_OPTIONS = {
  connectOrigins: [PRODUCTION_API_ORIGIN],
  allowEval: false,
  allowInlineStyles: false,
  upgradeInsecureRequests: true,
};

const DEVELOPMENT_OPTIONS = {
  connectOrigins: [PRODUCTION_API_ORIGIN, DEVELOPMENT_API_ORIGIN],
  allowEval: true,
  allowInlineStyles: true,
  upgradeInsecureRequests: false,
};

/** The pre-Block-C configuration, verbatim: no `headers()`, no middleware, no CSP. */
const PRE_BLOCK_C_NEXT_CONFIG = [
  'import type { NextConfig } from "next";',
  "",
  "const nextConfig: NextConfig = {",
  "  /* config options here */",
  "};",
  "",
  "export default nextConfig;",
].join("\n");

/** A plausible "we set a CSP" mistake: wildcards and a nonce-less script-src. */
const INLINE_SCRIPT_POLICY = [
  "default-src *",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src *",
].join("; ");

const failures: string[] = [];

const check = (label: string, condition: boolean, detail?: string): void => {
  if (condition) {
    console.log(`  OK   ${label}`);
    return;
  }

  const suffix = detail ? ` — ${detail}` : "";
  console.log(`  FAIL ${label}${suffix}`);
  failures.push(`${label}${suffix}`);
};

const section = (title: string): void => {
  console.log(`\n=== ${title} ===`);
};

/**
 * Strips comment-ONLY lines so the structural rules read code, not prose.
 *
 * `lib/csp.ts` documents the `https:` in `img-src` and `middleware.ts`
 * documents the header it does *not* set, so a raw text search would match the
 * documentation — the trap the P1.1 harness fell into.
 */
const stripCommentLines = (source: string): string =>
  source
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();

      return !(
        trimmed.startsWith("//") ||
        trimmed.startsWith("/*") ||
        trimmed.startsWith("*") ||
        trimmed.startsWith("*/")
      );
    })
    .join("\n");

const readSource = (file: string): string => stripCommentLines(readFileSync(file, "utf8"));

/** Every file under `root` whose name ends with one of `suffixes`, recursively. */
const collectFiles = (root: string, suffixes: readonly string[]): string[] => {
  const found: string[] = [];
  const entries = readdirSync(root);

  for (let index = 0; index < entries.length; index += 1) {
    const entry = join(root, entries[index]);
    const stats = statSync(entry);

    if (stats.isDirectory()) {
      found.push(...collectFiles(entry, suffixes));
      continue;
    }

    for (let suffix = 0; suffix < suffixes.length; suffix += 1) {
      if (entries[index].endsWith(suffixes[suffix])) {
        found.push(entry);
        break;
      }
    }
  }

  return found;
};

/** `default-src 'self'; script-src …` -> directive name to its source list. */
const parsePolicy = (policy: string): Map<string, string[]> => {
  const directives = new Map<string, string[]>();
  const parts = policy.split(";");

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index].trim();
    if (part.length === 0) continue;

    const space = part.indexOf(" ");
    const name = space === -1 ? part : part.slice(0, space);
    const value = space === -1 ? "" : part.slice(space + 1);

    directives.set(name, value.length === 0 ? [] : value.split(" "));
  }

  return directives;
};

const sourcesOf = (policy: string, directive: string): string[] =>
  parsePolicy(policy).get(directive) ?? [];

const hasSource = (policy: string, directive: string, source: string): boolean =>
  sourcesOf(policy, directive).includes(source);

interface PolicyExpectations {
  nonce: string;
  connectOrigins: readonly string[];
  allowEval: boolean;
  allowInlineStyles: boolean;
  upgradeInsecureRequests: boolean;
  reportUri?: string;
}

/**
 * The rules the admin policy must satisfy, as data.
 *
 * Returned as a list of violations rather than a boolean so the same rules can
 * judge the real policy (expect: none) and the controls (expect: some), which is
 * what makes those controls evidence instead of decoration.
 */
const policyViolations = (policy: string, expectations: PolicyExpectations): string[] => {
  const violations: string[] = [];
  const directives = parsePolicy(policy);

  const require = (condition: boolean, message: string): void => {
    if (!condition) violations.push(message);
  };

  const ordered = [
    "default-src",
    "base-uri",
    "object-src",
    "frame-ancestors",
    "form-action",
    "script-src",
    "style-src",
    "font-src",
    "img-src",
    "connect-src",
    "frame-src",
    "worker-src",
    "manifest-src",
  ];

  for (const name of ordered) {
    require(directives.has(name), `missing directive ${name}`);
  }

  const nonceToken = `'nonce-${expectations.nonce}'`;

  require(expectations.nonce.length > 0, "the nonce is empty, so the policy grants nothing");
  require(hasSource(policy, "script-src", nonceToken), `script-src must carry ${nonceToken}`);
  require(
    hasSource(policy, "script-src", "'strict-dynamic'"),
    "script-src must carry 'strict-dynamic'"
  );
  require(
    hasSource(policy, "script-src", "'self'"),
    "script-src must keep 'self' for browsers without 'strict-dynamic'"
  );
  require(
    !sourcesOf(policy, "script-src").includes("'unsafe-inline'"),
    "script-src must not allow 'unsafe-inline'"
  );
  require(
    sourcesOf(policy, "script-src").includes("'unsafe-eval'") === expectations.allowEval,
    `script-src 'unsafe-eval' must be ${expectations.allowEval ? "present" : "absent"}`
  );

  if (expectations.allowInlineStyles) {
    // `'unsafe-inline'` is ignored when a nonce is present in the same
    // directive, so the dev policy must not list both.
    require(
      hasSource(policy, "style-src", "'unsafe-inline'"),
      "the development style-src must allow 'unsafe-inline'"
    );
    require(
      !sourcesOf(policy, "style-src").includes(nonceToken),
      "the development style-src must not also carry a nonce (it would void 'unsafe-inline')"
    );
  } else {
    require(hasSource(policy, "style-src", nonceToken), `style-src must carry ${nonceToken}`);
    require(
      !sourcesOf(policy, "style-src").includes("'unsafe-inline'"),
      "style-src must not allow 'unsafe-inline'"
    );
  }

  require(
    hasSource(policy, "default-src", "'self'"),
    "default-src must be 'self', not a wildcard"
  );

  // `Array.from` rather than a `for…of` over the Map: iterating a Map needs
  // `downlevelIteration` in some of these tsconfigs, and the pattern is clearer
  // kept uniform across the two apps.
  const wildcards: string[] = [];
  const names = Array.from(directives.keys());
  for (let index = 0; index < names.length; index += 1) {
    const name = names[index];
    if ((directives.get(name) ?? []).includes("*")) wildcards.push(name);
  }
  require(wildcards.length === 0, `no directive may use a bare wildcard (found in: ${wildcards.join(", ")})`);

  for (const source of expectations.connectOrigins) {
    require(
      hasSource(policy, "connect-src", source),
      `connect-src must allow the API origin ${source}`
    );
  }
  require(hasSource(policy, "connect-src", "'self'"), "connect-src must allow same-origin requests");
  require(
    sourcesOf(policy, "connect-src").includes(DEVELOPMENT_API_ORIGIN) ===
      expectations.allowInlineStyles,
    "the local API origin belongs to the development policy only"
  );

  require(
    directives.get("frame-ancestors")?.join(" ") === "'none'",
    "frame-ancestors must be 'none' (the modern clickjacking control)"
  );
  require(directives.get("object-src")?.join(" ") === "'none'", "object-src must be 'none'");
  require(directives.get("base-uri")?.join(" ") === "'self'", "base-uri must be 'self'");
  require(directives.get("form-action")?.join(" ") === "'self'", "form-action must be 'self'");

  /*
   * `img-src … https:` is the admin's one deliberate loosening, and it must stay
   * deliberate: assert the wildcard-host form is present AND that no other
   * directive picked one up. A silent widening of script-src is the failure mode
   * this check exists to catch.
   */
  require(
    hasSource(policy, "img-src", "https:"),
    "img-src must allow any https host (operator-supplied image URLs)"
  );
  require(
    hasSource(policy, "img-src", "'self'") && hasSource(policy, "img-src", "data:"),
    "img-src must still allow 'self' and data:"
  );
  require(
    !sourcesOf(policy, "script-src").includes("https:") &&
      !sourcesOf(policy, "connect-src").includes("https:"),
    "the https: wildcard belongs to img-src alone"
  );

  require(
    directives.get("frame-src")?.join(" ") === TURNSTILE_ORIGIN,
    "frame-src must be exactly the Turnstile origin (the panel's only embed)"
  );
  require(
    hasSource(policy, "script-src", TURNSTILE_ORIGIN) &&
      hasSource(policy, "connect-src", TURNSTILE_ORIGIN),
    "script-src and connect-src must allow the Turnstile origin"
  );
  require(
    !policy.includes("accounts.google.com"),
    "the admin panel has no Google Sign-In, so no Google origin may appear here"
  );
  require(
    hasSource(policy, "font-src", "'self'"),
    "font-src must allow 'self' (Geist is self-hosted by next/font)"
  );
  require(
    !policy.includes("fontshare"),
    "the admin panel loads no Fontshare stylesheet"
  );

  require(
    directives.has("upgrade-insecure-requests") === expectations.upgradeInsecureRequests,
    `upgrade-insecure-requests must be ${
      expectations.upgradeInsecureRequests ? "present" : "absent"
    }`
  );

  const reportUri = directives.get("report-uri");
  if (expectations.reportUri) {
    require(
      reportUri !== undefined && reportUri.join(" ") === expectations.reportUri,
      "the configured report-uri must be emitted verbatim"
    );
  } else {
    require(
      reportUri === undefined,
      "no report-uri may be emitted when no collector is configured"
    );
  }

  return violations;
};

const main = (): void => {
  /* ── A. The nonce ──────────────────────────────────────────────────── */
  section("A. createNonce — CSPRNG-backed, unique, legal nonce-value");

  const nonce = createNonce();
  const nonces = new Set<string>();
  for (let index = 0; index < 1000; index += 1) {
    nonces.add(createNonce());
  }

  check(
    "returns a base64 string of 16 bytes (24 chars, '==' padded)",
    /^[A-Za-z0-9+/]{22}==$/.test(nonce),
    `got ${nonce}`
  );
  check("1000 calls produce 1000 distinct nonces", nonces.size === 1000, `got ${nonces.size}`);
  check(
    "the nonce contains no whitespace or ';' (it is spliced into a policy)",
    !/[;\s]/.test(nonce)
  );

  const cspModuleSource = readSource(CSP_MODULE_FILE);
  check(
    "the nonce comes from Web Crypto, not Math.random",
    /crypto\.getRandomValues\(/.test(cspModuleSource) && !/Math\.random/.test(cspModuleSource),
    "a guessable nonce is the same as no nonce"
  );
  check(
    "the module imports nothing (the harness and the Edge runtime both load it)",
    !/^\s*import\b/m.test(cspModuleSource),
    "an import would break the type-stripped harness"
  );

  /* ── B. The production policy ──────────────────────────────────────── */
  section("B. The shipped policy, directive by directive");

  const production = buildCsp(nonce, PRODUCTION_OPTIONS);
  const productionViolations = policyViolations(production, { nonce, ...PRODUCTION_OPTIONS });
  const productionDirectives = parsePolicy(production);

  check(
    "the production policy satisfies every rule",
    productionViolations.length === 0,
    productionViolations.join(" | ")
  );
  check(
    "directive order is stable (a diff of the policy stays readable)",
    Array.from(productionDirectives.keys()).join(",") ===
      "default-src,base-uri,object-src,frame-ancestors,form-action,script-src,style-src,font-src,img-src,connect-src,frame-src,worker-src,manifest-src,upgrade-insecure-requests"
  );
  check(
    "the nonce appears in script-src and style-src, and nowhere else",
    production.split(`'nonce-${nonce}'`).length - 1 === 2,
    `found ${production.split(`'nonce-${nonce}'`).length - 1}`
  );
  check(
    "worker-src allows blob: (Next spawns workers from blob URLs)",
    hasSource(production, "worker-src", "'self'") && hasSource(production, "worker-src", "blob:")
  );
  check(
    "no 'unsafe-inline' anywhere in the production policy",
    !production.includes("'unsafe-inline'")
  );
  check(
    "the production API origin replaces lib/api.ts's localhost fallback",
    hasSource(production, "connect-src", PRODUCTION_API_ORIGIN) &&
      !production.includes(DEVELOPMENT_API_ORIGIN)
  );

  /* ── C. The development policy ─────────────────────────────────────── */
  section("C. The development policy, which differs on purpose");

  const development = buildCsp(nonce, DEVELOPMENT_OPTIONS);
  const developmentViolations = policyViolations(development, {
    nonce,
    ...DEVELOPMENT_OPTIONS,
  });

  check(
    "the development policy satisfies every rule",
    developmentViolations.length === 0,
    developmentViolations.join(" | ")
  );
  check(
    "development allows 'unsafe-eval' (the bundler's eval source maps)",
    hasSource(development, "script-src", "'unsafe-eval'")
  );
  check(
    "development allows inline styles (Next's HMR style tags)",
    hasSource(development, "style-src", "'unsafe-inline'")
  );
  check(
    "development does NOT upgrade insecure requests (it *is* http)",
    !parsePolicy(development).has("upgrade-insecure-requests")
  );
  check(
    "development allows the local API origin lib/api.ts defaults to",
    hasSource(development, "connect-src", DEVELOPMENT_API_ORIGIN)
  );
  check(
    "development does NOT contain 'unsafe-inline' in script-src",
    !hasSource(development, "script-src", "'unsafe-inline'")
  );

  /* ── D. Purity ─────────────────────────────────────────────────────── */
  section("D. buildCsp is pure, and the nonce is load-bearing");

  check(
    "the same arguments produce the same string (twice in a row)",
    buildCsp(nonce, PRODUCTION_OPTIONS) === production
  );
  check(
    "a different nonce produces a different policy",
    buildCsp(createNonce(), PRODUCTION_OPTIONS) !== production
  );
  check(
    "an empty nonce is refused by the rules (the nonce rule is live)",
    policyViolations(buildCsp("", PRODUCTION_OPTIONS), { nonce: "", ...PRODUCTION_OPTIONS }).length > 0
  );

  const originsBefore = PRODUCTION_OPTIONS.connectOrigins.join(",");
  buildCsp(nonce, PRODUCTION_OPTIONS);
  check(
    "buildCsp does not mutate the options it is given (the caller's array survives)",
    PRODUCTION_OPTIONS.connectOrigins.join(",") === originsBefore
  );

  /* ── E. The static half: next.config.ts ────────────────────────────── */
  section("E. next.config.ts — the static headers");

  const nextConfig = readSource(NEXT_CONFIG_FILE);
  const expectedHeaders: [string, string][] = [
    ["X-Frame-Options", "DENY"],
    ["X-Content-Type-Options", "nosniff"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    ["Permissions-Policy", "camera=(), microphone=(), geolocation=()"],
  ];

  check("next.config.ts is read as code (comments stripped)", nextConfig.length > 0);

  for (const [key, value] of expectedHeaders) {
    check(
      `sets ${key}`,
      new RegExp(
        `key:\\s*"${key}"[\\s\\S]{0,80}?value:\\s*"${value.replace(/[()*,]/g, "\\$&")}"`
      ).test(nextConfig),
      "the value must match exactly"
    );
  }

  check(
    "does NOT set Strict-Transport-Security (left to the hosting provider)",
    !/Strict-Transport-Security/i.test(nextConfig)
  );
  check(
    "does NOT set a Content-Security-Policy (the nonce is per-response)",
    !/Content-Security-Policy/i.test(nextConfig)
  );
  check("applies them to every path", /source:\s*"\/\(\.\*\)"/.test(nextConfig));

  /* ── F. The per-response half: middleware.ts ───────────────────────── */
  section("F. middleware.ts — Report-Only, nonce forwarded, assets skipped");

  const middlewareSource = readSource(MIDDLEWARE_FILE);

  check("imports the policy from the pure module", /from "@\/lib\/csp"/.test(middlewareSource));
  check(
    "creates exactly one nonce per response",
    (middlewareSource.match(/createNonce\(\)/g) ?? []).length === 1
  );
  check(
    "ships the policy as Content-Security-Policy-Report-Only",
    /response\.headers\.set\(CSP_REPORT_ONLY_HEADER,\s*policy\)/.test(middlewareSource)
  );
  check(
    "forwards the policy on the REQUEST so Next can stamp the nonce",
    /requestHeaders\.set\(CSP_HEADER,\s*policy\)/.test(middlewareSource) &&
      /NextResponse\.next\(\{\s*request:\s*\{\s*headers:\s*requestHeaders\s*\}\s*\}\)/.test(middlewareSource)
  );
  check(
    "never sets an enforcing Content-Security-Policy on a response",
    !/response\.headers\.set\(\s*CSP_HEADER\b/.test(middlewareSource) &&
      !/headers\.set\(\s*"Content-Security-Policy"/.test(middlewareSource),
    "Block C must stay report-only for the 7-day window"
  );
  check(
    "derives the API origin from NEXT_PUBLIC_API_URL, like lib/api.ts does",
    /process\.env\.NEXT_PUBLIC_API_URL/.test(middlewareSource) &&
      /process\.env\.NEXT_PUBLIC_API_URL/.test(readSource(API_FILE))
  );
  check(
    "hardcodes no production API origin: it comes from NEXT_PUBLIC_API_URL",
    !/PRODUCTION_API_ORIGIN/.test(middlewareSource) && !/"https:\/\/[^"]*api[^"]*"/.test(middlewareSource)
  );
  check(
    "the local API origin is development-only",
    /isDevelopment \? \[DEVELOPMENT_API_ORIGIN\]/.test(middlewareSource)
  );
  check(
    "exports a matcher",
    /export const config\b/.test(middlewareSource) && /matcher:/.test(middlewareSource)
  );
  check(
    "the matcher skips Next's immutable build output and static images",
    /_next\/static/.test(middlewareSource) && /_next\/image/.test(middlewareSource)
  );
  check(
    "the CSP header names come from the shared module, not from string literals",
    /CSP_HEADER,\s*CSP_REPORT_ONLY_HEADER/.test(middlewareSource)
  );
  check(
    "CSP_REPORT_ONLY_HEADER really is the Report-Only header",
    CSP_REPORT_ONLY_HEADER === "Content-Security-Policy-Report-Only"
  );
  check("CSP_HEADER really is the enforcing header name", CSP_HEADER === "Content-Security-Policy");

  /* ── G. The policy must cover what this app renders ────────────────── */
  section("G. The policy covers what these screens actually render");

  const screenFiles = collectFiles(join(APP_ROOT, "app"), [".tsx"]).concat(
    collectFiles(join(APP_ROOT, "components"), [".tsx"])
  );

  const rawImageFiles: string[] = [];
  for (let index = 0; index < screenFiles.length; index += 1) {
    if (/<img\s/.test(readSource(screenFiles[index]))) rawImageFiles.push(screenFiles[index]);
  }

  check(
    "the screens render bare <img> tags (so img-src cannot be a host list)",
    rawImageFiles.length > 0,
    `found ${rawImageFiles.length}`
  );
  check(
    "img-src allows any https host, which is what those tags need",
    hasSource(production, "img-src", "https:"),
    "Block A already restricts every *stored* URL to https:// or a site-relative path"
  );
  check(
    "the login page renders no third-party script or frame",
    !/accounts\.google\.com|recaptcha|gstatic/.test(readSource(LOGIN_PAGE_FILE)),
    "Google sign-in is a storefront feature; the admin policy must not carry its origins"
  );
  check(
    "the panel mounts Cloudflare Turnstile (frame-src and script-src depend on it)",
    /<BotProtection\s*\/>/.test(readSource(LAYOUT_FILE)) &&
      /@marsidev\/react-turnstile/.test(readSource(join(APP_ROOT, "components", "bot-protection.tsx")))
  );
  check(
    "the sign-in screen consults the bot-protection gate before it proceeds",
    /isBotProtectionSatisfied/.test(readSource(LOGIN_PAGE_FILE))
  );
  check(
    "Geist is self-hosted, so font-src needs no external host",
    /from "next\/font\/google"/.test(readSource(LAYOUT_FILE)) &&
      !sourcesOf(production, "font-src").some((source) => source.startsWith("https://"))
  );
  check(
    "lib/api.ts's base URL is covered by connect-src in production",
    hasSource(production, "connect-src", PRODUCTION_API_ORIGIN)
  );

  // No live domain is built into the backend: production sets CORS_ORIGINS.
  const allowedOriginsFile = join(
    APP_ROOT,
    "..",
    "backend",
    "src",
    "config",
    "allowed-origins.ts"
  );

  if (!existsSync(allowedOriginsFile)) {
    console.log("  SKIP backend is not checked out beside this repository.");
  } else {
    const allowedOrigins = readSource(allowedOriginsFile);
    check(
      "the backend's built-in allowlist holds no live domain",
      !/'https:\/\//.test(allowedOrigins)
    );
    check(
      "and it does not trust a wildcard",
      !/https:\/\/\*/.test(allowedOrigins) && !allowedOrigins.includes("'*'")
    );
  }

  /* ── H. Controls ──────────────────────────────────────────────────── */
  section("H. Controls: the pre-Block-C shapes must fail these rules");

  const controlViolations = policyViolations(INLINE_SCRIPT_POLICY, {
    nonce,
    connectOrigins: [PRODUCTION_API_ORIGIN],
    allowEval: false,
    allowInlineStyles: false,
    upgradeInsecureRequests: true,
  });

  check(
    "control: a nonce-less, 'unsafe-inline' script policy is rejected",
    controlViolations.length > 0,
    "if this passes, the section B rules measure nothing"
  );
  check(
    "control: and it is rejected for the nonce and unsafe-inline reasons specifically",
    controlViolations.some((violation) => violation.includes("nonce")) &&
      controlViolations.some((violation) => violation.includes("unsafe-inline"))
  );
  check(
    "control: it is also rejected for missing directives",
    controlViolations.some((violation) => violation.startsWith("missing directive"))
  );
  check(
    "control: a policy with a wildcard script-src is rejected for the wildcard",
    policyViolations("script-src *; img-src *", { nonce, ...PRODUCTION_OPTIONS }).some((violation) =>
      violation.includes("bare wildcard")
    )
  );
  check(
    "control: the pre-Block-C next.config.ts has no headers() at all",
    !/headers\s*\(/.test(stripCommentLines(PRE_BLOCK_C_NEXT_CONFIG)),
    "the section E rules would find nothing to check"
  );
  check(
    "control: the section E rule does reject that file",
    !expectedHeaders.every(([key]) =>
      new RegExp(`key:\\s*"${key}"`).test(stripCommentLines(PRE_BLOCK_C_NEXT_CONFIG))
    )
  );
  check(
    "control: an enforcing response header is caught by the section F rule",
    /response\.headers\.set\(\s*CSP_HEADER\b/.test("response.headers.set(CSP_HEADER, policy);"),
    "the rule must be sensitive to the header it forbids"
  );
  check(
    "control: the img-src loosening does not silence the script-src rule",
    policyViolations(production.replace("'strict-dynamic'", ""), {
      nonce,
      ...PRODUCTION_OPTIONS,
    }).some((violation) => violation.includes("strict-dynamic")),
    "each rule must be independently live inside a policy that is otherwise correct"
  );

  /* ── I. Cross-repo parity ──────────────────────────────────────────── */
  section("I. Cross-repo: the two client policies stay one shape");

  if (!existsSync(FRONTEND_CSP_MODULE_FILE) || !existsSync(FRONTEND_NEXT_CONFIG_FILE)) {
    console.log(
      "  SKIP frontend is not checked out beside this repository, so the two\n" +
        "       policies could not be compared. Everything above is the CI-enforced half."
    );
  } else {
    const frontendSource = readSource(FRONTEND_CSP_MODULE_FILE);
    const frontendNextConfig = readSource(FRONTEND_NEXT_CONFIG_FILE);

    check(
      "both modules declare the same header constants",
      frontendSource.includes('export const CSP_HEADER = "Content-Security-Policy"') &&
        frontendSource.includes(
          'export const CSP_REPORT_ONLY_HEADER = "Content-Security-Policy-Report-Only"'
        )
    );
    check(
      "both set the same four static headers with the same values",
      expectedHeaders.every(
        ([key, value]) =>
          frontendNextConfig.includes(`key: "${key}"`) &&
          frontendNextConfig.includes(`value: "${value}"`)
      ) && !/Strict-Transport-Security/i.test(frontendNextConfig)
    );
    check(
      "the storefront carries the Google origins the admin panel must not",
      /accounts\.google\.com/.test(frontendSource) && !/accounts\.google\.com/.test(production)
    );
    check(
      "the storefront enumerates its image hosts; the admin panel cannot",
      frontendSource.includes("img-src 'self' data: blob: ${IMAGEKIT_ORIGIN}") &&
        hasSource(production, "img-src", "https:")
    );
    check(
      "neither app carries the other's third-party origins",
      !/fontshare/i.test(production) && !/fontshare/i.test(readSource(CSP_MODULE_FILE))
    );
  }

  /* ── Result ────────────────────────────────────────────────────────── */
  console.log("\n=== Result ===");

  if (failures.length > 0) {
    console.log(`FAILED (${failures.length}):`);
    for (const failure of failures) {
      console.log(`  - ${failure}`);
    }

    process.exitCode = 1;
    return;
  }

  console.log("All security-header checks passed.");
};

void main();
