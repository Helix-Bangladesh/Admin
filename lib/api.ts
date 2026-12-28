import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
// Explicit .ts extension: required by the CSRF client harness, which imports
// these modules directly to test the interceptor logic without a browser.
// This requires allowImportingTsExtensions in tsconfig.json.
import {
  CSRF_HEADER,
  clearCsrfToken,
  getCsrfToken,
  registerCsrfResync,
  resyncCsrfToken,
  setCsrfToken,
  shouldRetryCsrf,
} from "./csrf.ts";
import {
  TURNSTILE_HEADER,
  clearTurnstileToken,
  getTurnstileToken,
  isTurnstileRejection,
  refreshTurnstile,
} from "./turnstile.ts";
import type {
  AdminLoginChallenge,
  AdminSessionResponse,
  LoginCredentials,
  ResendOtpCredentials,
  VerifyOtpCredentials,
} from "./types/auth";

const STATE_CHANGING_METHODS = new Set(["post", "put", "patch", "delete"]);

/** A request config that has already spent its single CSRF retry. */
type CsrfAwareConfig = InternalAxiosRequestConfig & { csrfRetried?: boolean };

/** The same config, plus whether it carried a single-use Turnstile token. */
type TurnstileAwareConfig = CsrfAwareConfig & { turnstileSent?: boolean };

const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:5000/api";

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
});

// ── CSRF + Turnstile tokens: attach ──────────────────────────────────────────
// Both are read at request time, not at creation time, so a token obtained by a
// sign-in or by the `/admin/auth/me` re-sync is picked up by the very next request.
api.interceptors.request.use((config) => {
  const method = (config.method ?? "get").toLowerCase();

  if (!STATE_CHANGING_METHODS.has(method)) {
    return config;
  }

  const csrfToken = getCsrfToken();

  if (csrfToken !== null) {
    config.headers.set(CSRF_HEADER, csrfToken);
  }

  // Turnstile is SINGLE-USE, and it is spent here — on send — rather than on a
  // 2xx. Cloudflare redeems the token the moment Siteverify sees it, so a token
  // kept "until the request succeeds" is already dead on the next attempt: one
  // mistyped password would leave every retry failing TURNSTILE_FAILED.
  //
  // Spending it up front does NOT break the CSRF retry below. That retry
  // re-issues this same config object, whose headers already carry the token,
  // and the token is still unused because the CSRF guard refuses before any
  // route — and therefore before `requireTurnstile` — runs.
  const turnstileToken = getTurnstileToken();

  if (turnstileToken !== null) {
    config.headers.set(TURNSTILE_HEADER, turnstileToken);
    clearTurnstileToken();
    (config as TurnstileAwareConfig).turnstileSent = true;
  }

  return config;
});

/**
 * Mints a fresh challenge once the current request is done with its token.
 *
 * Runs after every response — success or failure — because the token is spent
 * either way and the NEXT attempt needs the new one ready. Two exceptions, both
 * deliberate:
 *
 *   - a CSRF retry that is about to be issued skips the refresh, because that
 *     retry re-sends the token this request carried and resetting the widget
 *     could invalidate it mid-flight;
 *   - an ordinary error that carried no token is a no-op, so a stray 404 does not
 *     spin the widget.
 */
const settleTurnstile = (
  config: unknown,
  refusedByTurnstile: boolean,
  retryingCsrf: boolean
): void => {
  if (retryingCsrf) return;

  const spentToken = (config as TurnstileAwareConfig | undefined)?.turnstileSent === true;

  if (spentToken || refusedByTurnstile) {
    refreshTurnstile();
  }
};

/**
 * Notified when an admin request is refused with 401.
 *
 * Registered by the auth provider (`lib/admin-auth.tsx`) so the shell can drop
 * its in-memory state and send the operator back to `/login`. The server remains
 * the authority — this is only how the UI learns about a decision the API
 * already made, and it fires for expiry, revocation and a deleted account alike.
 */
let sessionExpiredHandler: (() => void) | null = null;

export const onAdminSessionExpired = (handler: (() => void) | null): void => {
  sessionExpiredHandler = handler;
};

/**
 * Recovers a stale token.
 *
 * A token is bound to the session, so it goes stale when the session rotates: a
 * reload drops it (memory only) and a sign-in from another tab replaces the
 * cookie. `/admin/auth/me` returns a fresh one, which keeps recovery to the call
 * the session bootstrap already makes.
 *
 * Resolves `false` when the session cannot be re-read — the caller must then
 * give up rather than retry, or a signed-out user would loop forever.
 */
registerCsrfResync(async () => {
  try {
    const { data } = await api.get<AdminSessionResponse>("/admin/auth/me");
    setCsrfToken(data.csrfToken);

    return getCsrfToken() !== null;
  } catch {
    clearCsrfToken();

    return false;
  }
});

api.interceptors.response.use(
  (response) => {
    settleTurnstile(response.config, false, false);

    return response;
  },
  async (error: AxiosError) => {
    const status = error.response?.status;
    const body: unknown = error.response?.data;
    const config = error.config as TurnstileAwareConfig | undefined;

    /*
     * A 401 means no valid session. `ADMIN_ACCOUNT_DISABLED` arrives as a 403
     * because the session was valid and the *account* was refused — the operator
     * must still be sent back to sign in, since no admin API will work again.
     */
    const sessionTerminated =
      status === 401 ||
      (typeof body === "object" &&
        body !== null &&
        (body as { code?: unknown }).code === "ADMIN_ACCOUNT_DISABLED");

    if (sessionTerminated) {
      // Cleared unconditionally: the session this token was derived from can
      // never verify again.
      clearCsrfToken();

      settleTurnstile(config, false, false);

      // A rejected password on the sign-in screen is not an ended session, so it
      // must not replace the form's own error message.
      const refusedLogin = status === 401 && config?.url === "/admin/auth/login";

      if (!refusedLogin) {
        sessionExpiredHandler?.();
      }

      return Promise.reject(error);
    }

    const retryingCsrf =
      config !== undefined && shouldRetryCsrf(status, body, config.csrfRetried === true);

    settleTurnstile(config, isTurnstileRejection(status, body), retryingCsrf);

    if (config && retryingCsrf) {
      // Marked BEFORE awaiting the re-sync: a retry that fails must surface its
      // own 403 instead of starting another round trip.
      config.csrfRetried = true;

      if (await resyncCsrfToken()) {
        return api.request(config);
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Stores the token from an auth response and returns everything else.
 *
 * The token is dropped here rather than spread through: it is a session
 * credential, and React state, a React Query cache or a devtools snapshot is
 * somewhere it could be rendered or serialized by accident.
 */
const captureSession = (data: AdminSessionResponse): AdminSessionResponse => {
  setCsrfToken(data.csrfToken);

  const { csrfToken: _csrfToken, ...session } = data;
  void _csrfToken;

  return session;
};

/**
 * Admin authentication endpoints.
 *
 * `login` is step one and returns a challenge only — the operator is NOT
 * authenticated until `verifyOtp` succeeds, and nothing is stored client-side in
 * the meantime except the opaque challenge id held in component state.
 */
export const adminApi = {
  async login(credentials: LoginCredentials) {
    const response = await api.post<AdminLoginChallenge & { success: boolean }>(
      "/admin/auth/login",
      credentials
    );

    return response.data;
  },
  async verifyOtp(credentials: VerifyOtpCredentials) {
    const response = await api.post<AdminSessionResponse>("/admin/auth/verify-otp", credentials);

    return captureSession(response.data);
  },
  async resendOtp(payload: ResendOtpCredentials) {
    const response = await api.post<AdminLoginChallenge & { success: boolean }>(
      "/admin/auth/resend-otp",
      payload
    );

    return response.data;
  },
  async me() {
    const response = await api.get<AdminSessionResponse>("/admin/auth/me");

    return captureSession(response.data);
  },
  async logout() {
    try {
      const response = await api.post<{ success: boolean; message?: string }>("/admin/auth/logout");

      return response.data;
    } finally {
      // Runs even when the request fails: the session is revoked server-side, and
      // a token whose session may be gone must not stay in memory either.
      clearCsrfToken();
    }
  },
};
