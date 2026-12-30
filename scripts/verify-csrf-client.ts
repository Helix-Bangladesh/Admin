/**
 * P1.1 — admin CSRF client behaviour.
 *
 * Run with: npm run verify:csrf-client  (Node >= 23.6, or Node 22.18+)
 *
 * This harness drives the REAL axios instance from `lib/api.ts` through a
 * scripted adapter — the real request interceptor, the real response
 * interceptor, the real re-sync handler, the real token store and the real
 * `authApi` wrappers. It does not re-implement the retry logic, because a
 * harness that mirrors the app only proves the mirror.
 *
 * The behaviour under test is a loop bound: a stale token must be retried
 * exactly once, a second rejection must surface to the user, and a 403 from any
 * other control must never be retried at all. An unbounded retry here is a
 * request storm against a production API, so each of those is asserted
 * separately, and a negative control confirms that a request which never fails
 * is not retried.
 *
 * Node runs the TypeScript directly by stripping types, so this file must stay
 * erasable (no enums, no namespaces, no parameter properties).
 *
 * Exits non-zero if any check fails.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { api, adminApi } from "../lib/api.ts";
import {
  CSRF_HEADER,
  CSRF_REJECTED_MESSAGE,
  clearCsrfToken,
  getCsrfToken,
  isCsrfRejection,
  setCsrfToken,
  shouldRetryCsrf,
} from "../lib/csrf.ts";
import {
  TURNSTILE_HEADER,
  TURNSTILE_VERIFIED_KEY,
  clearTurnstileToken,
  getTurnstileToken,
  markTurnstileVerified,
  setTurnstileToken,
} from "../lib/turnstile.ts";

const CSRF_REJECTED_BODY = { success: false, message: CSRF_REJECTED_MESSAGE };
/** What the Origin guard answers. Must never trigger a retry. */
const ORIGIN_REJECTED_BODY = { success: false, message: "Request blocked — untrusted origin" };
const CORS_REJECTED_BODY = { success: false, message: "Origin not allowed" };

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

const describeError = (error: unknown): string => {
  if (error instanceof AxiosError) {
    return `AxiosError(status=${String(error.response?.status)})`;
  }

  return error instanceof Error ? error.message : String(error);
};

/**
 * Strips comment-ONLY lines so the hygiene checks read code, not prose.
 *
 * `lib/csrf.ts` documents the rule it follows ("never localStorage, never
 * sessionStorage"), and a raw text search matches that documentation — which is
 * how the frontend copy of this harness first reported a violation that did not
 * exist.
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

/* ───────────────────────── scripted axios adapter ───────────────────────── */

type Attempt = {
  method: string;
  url: string;
  csrf: string | undefined;
  turnstile: string | undefined;
};

type Outcome = {
  status: number;
  body: unknown;
};

let script: Outcome[] = [];
const attempts: Attempt[] = [];

const headerOf = (config: InternalAxiosRequestConfig, name: string): string | undefined => {
  const value: unknown = config.headers.get(name);

  return typeof value === "string" && value.length > 0 ? value : undefined;
};

/**
 * Replaces the network with a script. Each request consumes the next outcome.
 * Exhausting the script throws, so a runaway retry loop fails loudly instead of
 * silently reusing a response.
 */
const installAdapter = (outcomes: Outcome[]): void => {
  script = outcomes;
  attempts.length = 0;

  api.defaults.adapter = async (config) => {
    const outcome = script.shift();

    attempts.push({
      method: (config.method ?? "").toUpperCase(),
      url: config.url ?? "",
      csrf: headerOf(config, CSRF_HEADER),
      turnstile: headerOf(config, TURNSTILE_HEADER),
    });

    if (outcome === undefined) {
      throw new AxiosError("harness: the request script is exhausted (retry loop?)", "HARNESS");
    }

    const response: AxiosResponse = {
      data: outcome.body,
      status: outcome.status,
      statusText: "",
      headers: {},
      config,
    };

    if (outcome.status < 400) {
      return response;
    }

    throw new AxiosError(
      `Request failed with status code ${outcome.status}`,
      "ERR_BAD_REQUEST",
      config,
      undefined,
      response
    );
  };
};

const ok = (body: unknown): Outcome => ({ status: 200, body });
const forbidden = (body: unknown): Outcome => ({ status: 403, body });
const unauthorized: Outcome = { status: 401, body: { success: false, message: "Not authorized" } };

/** Fresh token `/admin/auth/me` hands back during a re-sync. */
const ME_WITH_FRESH_TOKEN = ok({
  success: true,
  message: "Token is valid!",
  csrfToken: "fresh-token",
});

/* ───────────────────────────── checks ───────────────────────────── */

const main = async (): Promise<void> => {
  /* ── A. rejection discrimination ───────────────────────────────────── */
  section("A. Only the CSRF 403 counts as one");

  check(
    "a 403 carrying the CSRF message is a CSRF rejection",
    isCsrfRejection(403, CSRF_REJECTED_BODY),
    "the CSRF 403 was not recognised"
  );
  check(
    "a 403 from the Origin guard is not a CSRF rejection",
    !isCsrfRejection(403, ORIGIN_REJECTED_BODY) && !isCsrfRejection(403, CORS_REJECTED_BODY),
    "an origin 403 would be retried"
  );
  check(
    "a 403 with no body, a null body or a string body is not a CSRF rejection",
    !isCsrfRejection(403, undefined) && !isCsrfRejection(403, null) && !isCsrfRejection(403, "Forbidden"),
    "a bodiless 403 would be retried"
  );
  check(
    "the same message on a different status is not a CSRF rejection",
    !isCsrfRejection(200, CSRF_REJECTED_BODY) && !isCsrfRejection(401, CSRF_REJECTED_BODY),
    "the status is being ignored"
  );
  check(
    "a missing status is not a CSRF rejection",
    !isCsrfRejection(undefined, CSRF_REJECTED_BODY),
    "an unknown status would be retried"
  );

  /* ── B. retry bound ────────────────────────────────────────────────── */
  section("B. The retry fires at most once");

  check(
    "the first CSRF 403 is retried",
    shouldRetryCsrf(403, CSRF_REJECTED_BODY, false),
    "a stale token is never retried"
  );
  check(
    "the second CSRF 403 is NOT retried — it surfaces",
    !shouldRetryCsrf(403, CSRF_REJECTED_BODY, true),
    "the retry is unbounded"
  );
  check(
    "a non-CSRF 403 is never retried, first attempt or not",
    !shouldRetryCsrf(403, ORIGIN_REJECTED_BODY, false) && !shouldRetryCsrf(403, ORIGIN_REJECTED_BODY, true),
    "an origin 403 would be retried"
  );
  check(
    "a non-403 is never retried",
    !shouldRetryCsrf(500, CSRF_REJECTED_BODY, false) && !shouldRetryCsrf(undefined, CSRF_REJECTED_BODY, false),
    "a non-403 would be retried"
  );

  /* ── C. the real interceptor: recover ──────────────────────────────── */
  section("C. A stale token is recovered, once");

  installAdapter([forbidden(CSRF_REJECTED_BODY), ME_WITH_FRESH_TOKEN, ok({ success: true })]);
  setCsrfToken("stale-token");

  const recovered = await api.post("/admin/products", { name: "probe" });

  check(
    "the retried request succeeds",
    recovered.status === 200 && recovered.data !== null,
    `status ${recovered.status}`
  );
  check(
    "exactly three requests were made: the 403, one /admin/auth/me, one retry",
    attempts.length === 3,
    attempts.map((attempt) => `${attempt.method} ${attempt.url}`).join(" | ")
  );
  check(
    "the first attempt carried the stale token",
    attempts[0]?.csrf === "stale-token",
    `sent "${String(attempts[0]?.csrf)}"`
  );
  check(
    "the re-sync called /admin/auth/me (no extra endpoint was invented)",
    attempts[1]?.method === "GET" && attempts[1]?.url === "/admin/auth/me",
    `${String(attempts[1]?.method)} ${String(attempts[1]?.url)}`
  );
  check(
    "the retry carried the refreshed token",
    attempts[2]?.csrf === "fresh-token",
    `sent "${String(attempts[2]?.csrf)}"`
  );

  /* ── D. the real interceptor: do not loop ──────────────────────────── */
  section("D. Two consecutive 403s do not loop");

  installAdapter([
    forbidden(CSRF_REJECTED_BODY),
    ME_WITH_FRESH_TOKEN,
    forbidden(CSRF_REJECTED_BODY),
  ]);
  setCsrfToken("stale-token");

  let loopError: unknown = null;

  try {
    await api.post("/admin/products", { name: "probe" });
  } catch (error) {
    loopError = error;
  }

  check(
    "the second 403 surfaces to the caller",
    loopError instanceof AxiosError && loopError.response?.status === 403,
    `rejected with ${describeError(loopError)}`
  );
  check(
    "the second 403 body is the CSRF rejection, not a harness artifact",
    loopError instanceof AxiosError && isCsrfRejection(loopError.response?.status, loopError.response?.data),
    `body ${JSON.stringify(loopError instanceof AxiosError ? loopError.response?.data : null)}`
  );
  check(
    "exactly three requests were made — no fourth attempt, no infinite loop",
    attempts.length === 3,
    `${attempts.length}: ${attempts.map((attempt) => `${attempt.method} ${attempt.url}`).join(" | ")}`
  );
  check(
    "the re-sync ran exactly once, not once per failure",
    attempts.filter((attempt) => attempt.url === "/admin/auth/me").length === 1,
    attempts.map((attempt) => attempt.url).join(" | ")
  );

  /* ── E. the real interceptor: other 403s ───────────────────────────── */
  section("E. A 403 from another control is passed straight through");

  installAdapter([forbidden(ORIGIN_REJECTED_BODY)]);
  setCsrfToken("current-token");

  let originError: unknown = null;

  try {
    await api.post("/admin/products", { name: "probe" });
  } catch (error) {
    originError = error;
  }

  check(
    "the origin 403 is surfaced unchanged",
    originError instanceof AxiosError && originError.response?.data === ORIGIN_REJECTED_BODY,
    describeError(originError)
  );
  check(
    "no retry was attempted and /admin/auth/me was never called",
    attempts.length === 1,
    `${attempts.length}: ${attempts.map((attempt) => attempt.url).join(" | ")}`
  );

  /* ── F. the real interceptor: give up cleanly ──────────────────────── */
  section("F. A failed re-sync gives up instead of retrying");

  installAdapter([forbidden(CSRF_REJECTED_BODY), unauthorized]);
  setCsrfToken("stale-token");

  let signedOutError: unknown = null;

  try {
    await api.post("/admin/products", { name: "probe" });
  } catch (error) {
    signedOutError = error;
  }

  check(
    "the original 403 is surfaced, not the 401 from /admin/auth/me",
    signedOutError instanceof AxiosError && signedOutError.response?.status === 403,
    describeError(signedOutError)
  );
  check(
    "the request was not retried after the session could not be re-read",
    attempts.length === 2 && attempts.filter((attempt) => attempt.method === "POST").length === 1,
    `${attempts.length}: ${attempts.map((attempt) => `${attempt.method} ${attempt.url}`).join(" | ")}`
  );
  check(
    "the in-memory token was dropped with the session",
    getCsrfToken() === null,
    `token still held: ${getCsrfToken() === null ? "no" : "YES"}`
  );

  /* ── G. reads and 401s ─────────────────────────────────────────────── */
  section("G. Reads are untouched");

  installAdapter([ok({ status: "ok" })]);
  setCsrfToken("current-token");

  const read = await api.get("/admin/products");

  check(
    "a GET succeeds and is not given the CSRF header (the backend never checks one)",
    read.status === 200 && attempts[0]?.csrf === undefined,
    `method ${String(attempts[0]?.method)} sent "${String(attempts[0]?.csrf)}"`
  );

  installAdapter([unauthorized]);
  setCsrfToken("current-token");

  let expiredError: unknown = null;

  try {
    await api.post("/admin/products", { name: "probe" });
  } catch (error) {
    expiredError = error;
  }

  check(
    "a 401 is surfaced and drops the token (the session it was derived from is gone)",
    expiredError instanceof AxiosError &&
      expiredError.response?.status === 401 &&
      getCsrfToken() === null,
    describeError(expiredError)
  );

  /* ── H. the adminApi wrappers ──────────────────────────────────────── */
  section("H. Token capture through adminApi");

  const profileBody = {
    id: "1",
    email: "admin@example.com",
    name: "Probe Owner",
    role: "owner",
    permissions: [],
    isActive: true,
  };

  installAdapter([
    ok({
      success: true,
      admin: profileBody,
      session: { expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString() },
      csrfToken: "token-from-me",
    }),
  ]);
  clearCsrfToken();

  const me = await adminApi.me();

  check(
    "adminApi.me() stores the token from the response body",
    getCsrfToken() === "token-from-me",
    `held "${String(getCsrfToken())}"`
  );
  check(
    "adminApi.me() does not hand the token back to the caller",
    !("csrfToken" in me) && me.admin?.email === "admin@example.com",
    `keys: ${Object.keys(me).join(",")}`
  );

  installAdapter([
    ok({
      success: true,
      admin: profileBody,
      session: { expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString() },
      csrfToken: "token-from-verify",
    }),
  ]);
  clearCsrfToken();

  const verified = await adminApi.verifyOtp({ challengeId: "probe-challenge-id-0123456789", otp: "123456" });

  check(
    "adminApi.verifyOtp() stores the token, so the session works immediately after the code",
    getCsrfToken() === "token-from-verify",
    `held "${String(getCsrfToken())}"`
  );
  check(
    "adminApi.verifyOtp() does not hand the token back to the caller",
    !("csrfToken" in verified) && verified.admin?.role === "owner",
    `keys: ${Object.keys(verified).join(",")}`
  );

  installAdapter([ok({ success: true, message: "Signed out successfully" })]);
  setCsrfToken("token-to-forget");

  await adminApi.logout();

  check(
    "adminApi.logout() clears the token",
    getCsrfToken() === null,
    `held "${String(getCsrfToken())}"`
  );

  // Signing out must clear the token even when the request itself fails — the
  // session is revoked server-side regardless, so a kept token would only
  // produce 403s on the next write.
  installAdapter([forbidden(ORIGIN_REJECTED_BODY)]);
  setCsrfToken("token-to-forget");

  let logoutError: unknown = null;

  try {
    await adminApi.logout();
  } catch (error) {
    logoutError = error;
  }

  check(
    "a FAILED logout still clears the token",
    logoutError !== null && getCsrfToken() === null,
    `held "${String(getCsrfToken())}"`
  );

  /* ── I. negative control ───────────────────────────────────────────── */
  section("I. Negative control");

  installAdapter([ok({ success: true })]);
  setCsrfToken("current-token");

  const success = await api.post("/admin/products", { name: "probe" });

  check(
    "NC: a request that never fails is not retried (the retry is triggered by the 403, not by writes)",
    success.status === 200 && attempts.length === 1,
    `${attempts.length}: ${attempts.map((attempt) => attempt.url).join(" | ")}`
  );
  check(
    "NC: and it carried the token on the single attempt it made",
    attempts[0]?.csrf === "current-token",
    `sent "${String(attempts[0]?.csrf)}"`
  );

  /* ── J. hygiene ────────────────────────────────────────────────────── */
  section("J. The token never leaves memory");

  const csrfSource = stripCommentLines(
    readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "lib", "csrf.ts"), "utf8")
  );

  check(
    "the token is not persisted to localStorage or sessionStorage",
    !/localStorage|sessionStorage/.test(csrfSource),
    "the CSRF module touches web storage"
  );
  check(
    "the token is not written to a document cookie",
    !/document\.cookie/.test(csrfSource),
    "the CSRF module writes a cookie"
  );
  check(
    "the token is never logged, in any environment",
    !/console\./.test(csrfSource),
    "the CSRF module logs"
  );
  check(
    "the module holds the token in a module-scope binding, not a global",
    /let csrfToken: string \| null = null;/.test(csrfSource) && !/window\.|globalThis\./.test(csrfSource),
    "the token lives somewhere longer-lived than the module"
  );
  check(
    "clearing really clears",
    (clearCsrfToken(), getCsrfToken() === null),
    "the token survived a clear"
  );

  /* ── K. The Turnstile token is single-use ─────────────────────────── */
  section("K. The Turnstile token is attached once, and a spent one is replaced");

  // `refreshTurnstile()` reaches for `window.turnstile.reset()`. Node has no
  // window, so a minimal stub is installed to observe it, and removed after.
  let resets = 0;
  const verifiedFlags = new Map<string, string>();

  (globalThis as { window?: unknown }).window = {
    turnstile: {
      reset: () => {
        resets += 1;
      },
    },
    sessionStorage: {
      getItem: (key: string) => verifiedFlags.get(key) ?? null,
      setItem: (key: string, value: string) => verifiedFlags.set(key, value),
      removeItem: (key: string) => verifiedFlags.delete(key),
    },
  };

  try {
    // 1. A read never carries the token, and must not spend it either.
    resets = 0;
    clearTurnstileToken();
    setTurnstileToken("token-read");
    installAdapter([ok({ success: true })]);
    await api.get("/admin/auth/me");
    check(
      "a GET neither sends nor spends the token",
      attempts[0]?.turnstile === undefined && getTurnstileToken() === "token-read",
      `header=${String(attempts[0]?.turnstile)} store=${String(getTurnstileToken())}`
    );
    check("and a read does not spin the widget", resets === 0, String(resets));

    // 2. A write sends it, and spends it in the same step. Spending on send is
    //    what stops a redeemed token being replayed: Cloudflare redeems it the
    //    moment Siteverify sees it, whatever the route then answers.
    setTurnstileToken("token-write");
    markTurnstileVerified();
    installAdapter([ok({ success: true })]);
    await api.post("/admin/auth/login", { email: "a@b.c", password: "secret123" });
    check(
      "a POST sends the token",
      attempts[0]?.turnstile === "token-write",
      String(attempts[0]?.turnstile)
    );
    check(
      "and the store is empty straight afterwards (single-use)",
      getTurnstileToken() === null,
      String(getTurnstileToken())
    );
    check(
      "and the verified flag is cleared with it, so the gate waits for the new token",
      !verifiedFlags.has(TURNSTILE_VERIFIED_KEY),
      String(verifiedFlags.get(TURNSTILE_VERIFIED_KEY))
    );
    check("so a spent token asks the widget for a fresh challenge", resets === 1, String(resets));

    // 3. The CSRF retry must re-send the SAME token: that first attempt was
    //    refused before any route ran, so its token was never redeemed.
    resets = 0;
    setTurnstileToken("token-retry");
    installAdapter([
      forbidden(CSRF_REJECTED_BODY),
      ME_WITH_FRESH_TOKEN,
      ok({ success: true }),
    ]);
    await api.post("/admin/auth/login", { email: "a@b.c", password: "secret123" });

    const loginAttempts = attempts.filter((attempt) => attempt.url === "/admin/auth/login");

    check(
      "a CSRF retry carries the SAME token rather than a missing header",
      loginAttempts.length === 2 &&
        loginAttempts[0]?.turnstile === "token-retry" &&
        loginAttempts[1]?.turnstile === "token-retry",
      loginAttempts.map((attempt) => String(attempt.turnstile)).join(", ")
    );
    check(
      "and the widget is refreshed exactly once — for the attempt that reached the route",
      resets === 1,
      String(resets)
    );
  } finally {
    delete (globalThis as { window?: unknown }).window;
    clearTurnstileToken();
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

  console.log("All admin CSRF checks passed.");
};

void main();
