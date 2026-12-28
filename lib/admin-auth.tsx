"use client";

import { formatApiError, readApiErrorCode, readRetryAfterSeconds } from "@/lib/api-errors";
import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { adminApi, onAdminSessionExpired } from "./api";
import type {
  AdminLoginChallenge,
  AdminProfile,
  LoginCredentials,
  VerifyOtpCredentials,
} from "./types/auth";

/**
 * Admin session state.
 *
 * There is no "customer" state: this app only ever authenticates against
 * `/api/admin/auth/*`, which answers 401 for anything that is not a live admin
 * session. `loading` exists so the shell does not flash the login screen while
 * the first `/me` call is in flight.
 */
export type AdminSessionStatus = "loading" | "admin" | "unauthenticated";

type RequestOtpResult =
  | { ok: true; challenge: AdminLoginChallenge }
  | { ok: false; message: string; code?: string; retryAfterSeconds?: number };

type VerifyOtpResult =
  | { ok: true; user: AdminProfile }
  | { ok: false; message: string; code?: string; retryAfterSeconds?: number };

type AdminAuthContextValue = {
  sessionStatus: AdminSessionStatus;
  user: AdminProfile | null;
  error: string | null;
  isAdmin: boolean;
  /** Server-reported session expiry, for display only — never the control. */
  sessionExpiresAt: string | null;
  requestOtp: (credentials: LoginCredentials) => Promise<RequestOtpResult>;
  resendOtp: (challengeId: string) => Promise<RequestOtpResult>;
  verifyOtp: (credentials: VerifyOtpCredentials) => Promise<VerifyOtpResult>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [sessionStatus, setSessionStatus] = useState<AdminSessionStatus>("loading");
  const [user, setUser] = useState<AdminProfile | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Avoids setting state after unmount when a request outlives the provider. */
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setSessionExpiresAt(null);
    setSessionStatus("unauthenticated");
  }, []);

  const applySession = useCallback((profile: AdminProfile, expiresAt: string | null) => {
    setUser(profile);
    setSessionExpiresAt(expiresAt);
    setSessionStatus("admin");
    setError(null);
  }, []);

  /**
   * Any admin request refused with 401 means the server has already ended the
   * session (expiry, revocation, disabled or deleted account). The UI mirrors
   * that decision; it never makes it.
   */
  useEffect(() => {
    onAdminSessionExpired(() => {
      if (!mounted.current) return;

      clearSession();
      setError("Your admin session has ended. Please sign in again.");
    });

    return () => onAdminSessionExpired(null);
  }, [clearSession]);

  type SessionOutcome =
    | { kind: "admin"; admin: AdminProfile; expiresAt: string }
    | { kind: "unauthenticated"; message: string | null };

  /** Reads the current session without touching state. */
  const readSession = useCallback(async (): Promise<SessionOutcome> => {
    try {
      const session = await adminApi.me();

      return { kind: "admin", admin: session.admin, expiresAt: session.session.expiresAt };
    } catch (requestError) {
      const status = (requestError as { response?: { status?: number } } | undefined)?.response
        ?.status;

      // 401/403 is the expected "not signed in" answer, not a failure to report.
      return {
        kind: "unauthenticated",
        message:
          status === 401 || status === 403
            ? null
            : "Unable to verify the current admin session. Check your connection and try again.",
      };
    }
  }, []);

  const applyOutcome = useCallback(
    (outcome: SessionOutcome) => {
      if (outcome.kind === "admin") {
        applySession(outcome.admin, outcome.expiresAt);
        return;
      }

      clearSession();
      setError(outcome.message);
    },
    [applySession, clearSession]
  );

  /*
   * Session bootstrap. The setState calls happen after the first `await`, so the
   * shell renders its "checking" state instead of cascading an update during the
   * effect body.
   */
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const outcome = await readSession();

      if (cancelled) return;

      applyOutcome(outcome);
    })();

    return () => {
      cancelled = true;
    };
  }, [applyOutcome, readSession]);

  const refreshSession = useCallback(async () => {
    setSessionStatus("loading");
    setError(null);

    applyOutcome(await readSession());
  }, [applyOutcome, readSession]);

  const requestOtp = useCallback(async (credentials: LoginCredentials): Promise<RequestOtpResult> => {
    setError(null);

    try {
      const challenge = await adminApi.login(credentials);

      if (typeof challenge.challengeId !== "string" || challenge.challengeId === "") {
        const message = "Sign in failed. Please try again.";
        setError(message);

        return { ok: false, message };
      }

      return {
        ok: true,
        challenge: {
          challengeId: challenge.challengeId,
          expiresAt: challenge.expiresAt,
          otpExpiresInSeconds: challenge.otpExpiresInSeconds,
        },
      };
    } catch (requestError) {
      const message = formatApiError(
        requestError,
        "Sign in failed. Check your credentials or backend connection."
      );

      setError(message);

      return {
        ok: false,
        message,
        code: readApiErrorCode(requestError),
        retryAfterSeconds: readRetryAfterSeconds(requestError),
      };
    }
  }, []);

  const resendOtp = useCallback(async (challengeId: string): Promise<RequestOtpResult> => {
    setError(null);

    try {
      const challenge = await adminApi.resendOtp({ challengeId });

      return {
        ok: true,
        challenge: {
          challengeId: challenge.challengeId,
          expiresAt: challenge.expiresAt,
          otpExpiresInSeconds: challenge.otpExpiresInSeconds,
        },
      };
    } catch (requestError) {
      const message = formatApiError(
        requestError,
        "Could not resend the verification code. Please try again."
      );

      setError(message);

      return {
        ok: false,
        message,
        code: readApiErrorCode(requestError),
        retryAfterSeconds: readRetryAfterSeconds(requestError),
      };
    }
  }, []);

  const verifyOtp = useCallback(
    async (credentials: VerifyOtpCredentials): Promise<VerifyOtpResult> => {
      setError(null);

      try {
        await adminApi.verifyOtp(credentials);

        /*
         * Confirm the profile through `/me` before the UI treats the operator as
         * signed in. That is the documented contract, and it also proves the
         * cookie the API just set is actually accepted — a session that cannot be
         * read back is not a session.
         */
        const session = await adminApi.me();

        if (!mounted.current) {
          return { ok: true, user: session.admin };
        }

        applySession(session.admin, session.session.expiresAt);

        return { ok: true, user: session.admin };
      } catch (requestError) {
        const message = formatApiError(requestError, "Verification failed. Please try again.");
        const code = readApiErrorCode(requestError);

        setError(message);

        // A rejected code never leaves a session behind; make sure the UI agrees.
        clearSession();

        return {
          ok: false,
          message,
          code,
          retryAfterSeconds: readRetryAfterSeconds(requestError),
        };
      }
    },
    [applySession, clearSession]
  );

  const signOut = useCallback(async () => {
    await adminApi.logout().catch(() => undefined);

    clearSession();
    setError(null);
  }, [clearSession]);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      sessionStatus,
      user,
      error,
      isAdmin: sessionStatus === "admin",
      sessionExpiresAt,
      requestOtp,
      resendOtp,
      verifyOtp,
      signOut,
      refreshSession,
    }),
    [
      error,
      refreshSession,
      requestOtp,
      resendOtp,
      sessionExpiresAt,
      sessionStatus,
      signOut,
      user,
      verifyOtp,
    ]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);

  if (!context) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }

  return context;
}
