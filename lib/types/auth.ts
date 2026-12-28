/**
 * Admin authentication types.
 *
 * The admin panel talks exclusively to `/api/admin/auth/*`. There is no customer
 * session in this app: the account behind the (httpOnly) `admin_token` cookie is
 * always an administrator, and the API answers 401 for anything else.
 */

/** Roles the admin API can return. Both may sign in; `permissions` refines them. */
export type AdminRole = "owner" | "admin";

/**
 * What the shell renders (sidebar, header).
 *
 * `role` includes the customer values because this shape is also what a
 * defensive UI check compares against; the admin API never returns them.
 */
export type AuthUser = {
  id: string;
  username?: string;
  name?: string | null;
  email?: string;
  avatar?: string;
  role: "user" | "admin" | "owner";
  createdAt?: string;
};

/** The admin profile returned by `verify-otp` and `/api/admin/auth/me`. */
export type AdminProfile = AuthUser & {
  role: AdminRole;
  email: string;
  permissions: string[];
  isActive: boolean;
};

export type LoginCredentials = {
  email: string;
  password: string;
};

/** The second step is keyed by the challenge, not by the email address. */
export type VerifyOtpCredentials = {
  challengeId: string;
  otp: string;
};

export type ResendOtpCredentials = {
  challengeId: string;
};

/** What the password step (and a resend) answers with. No session, no token. */
export type AdminLoginChallenge = {
  challengeId: string;
  /** ISO timestamp of the code's expiry, so the UI can count down honestly. */
  expiresAt: string;
  /** Lifetime in seconds as configured on the server (default 300). */
  otpExpiresInSeconds?: number;
};

/**
 * What a successful OTP verification (and `/me`) answers with.
 *
 * The session token itself is deliberately absent: it only ever exists in the
 * httpOnly cookie. `csrfToken` is different — it is not a credential on its own
 * (it proves nothing without the cookie it was derived from) and `lib/api.ts`
 * consumes it before any component sees the object.
 */
export type AdminSessionResponse = {
  csrfToken?: string | null;
  admin: AdminProfile;
  session: {
    expiresAt: string;
  };
};

/** Codes the API returns for OTP refusals, so the UI can react precisely. */
export type AdminAuthErrorCode =
  | "CHALLENGE_NOT_FOUND"
  | "OTP_EXPIRED"
  | "OTP_ALREADY_USED"
  | "OTP_ATTEMPT_LIMIT"
  | "OTP_INVALID"
  | "OTP_RESEND_COOLDOWN"
  | "ADMIN_SESSION_REQUIRED"
  | "ADMIN_SESSION_INVALID"
  | "ADMIN_SESSION_EXPIRED"
  | "ADMIN_SESSION_REVOKED"
  | "ADMIN_ACCOUNT_DISABLED";
