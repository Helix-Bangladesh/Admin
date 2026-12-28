"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Eye, EyeOff, Shield } from "lucide-react";
import { useAdminAuth } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isBotProtectionSatisfied } from "@/lib/turnstile";
import type { AdminLoginChallenge } from "@/lib/types/auth";

const RESEND_COOLDOWN_SECONDS = 60;

/**
 * Codes after which the challenge is gone for good.
 *
 * The server has already voided it, so letting the operator keep typing into the
 * OTP box would only produce identical refusals. Any of these sends them back to
 * the password step with the reason still on screen.
 */
const TERMINAL_CHALLENGE_CODES = new Set([
  "CHALLENGE_NOT_FOUND",
  "OTP_EXPIRED",
  "OTP_ALREADY_USED",
  "OTP_ATTEMPT_LIMIT",
]);

const formatCountdown = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  return `${minutes}:${String(remainder).padStart(2, "0")}`;
};

export default function LoginPage() {
  const router = useRouter();
  const { sessionStatus, requestOtp, resendOtp, verifyOtp, error: sessionError } = useAdminAuth();
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [challenge, setChallenge] = useState<AdminLoginChallenge | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (sessionStatus === "admin") {
      router.replace("/dashboard");
    }
  }, [router, sessionStatus]);

  // One ticker for both the resend cooldown and the code's remaining lifetime.
  useEffect(() => {
    if (cooldown <= 0 && secondsLeft <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      setCooldown((current) => Math.max(0, current - 1));
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown, secondsLeft]);

  const beginChallenge = (next: AdminLoginChallenge) => {
    setChallenge(next);
    setOtp("");
    setStep("otp");
    setCooldown(RESEND_COOLDOWN_SECONDS);
    setSecondsLeft(
      Math.max(
        0,
        Math.round((new Date(next.expiresAt).getTime() - Date.now()) / 1000) ||
          next.otpExpiresInSeconds ||
          0
      )
    );
  };

  const backToCredentials = () => {
    setStep("credentials");
    setChallenge(null);
    setOtp("");
    setSecondsLeft(0);
    setCooldown(0);
  };

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Cloudflare Turnstile gate: the invisible challenge sets this once it has
    // solved. It fails open when no site key is configured (see lib/turnstile).
    if (!isBotProtectionSatisfied()) {
      setError("Just a moment — we're completing a quick security check. Please try again.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const result = await requestOtp({ email, password });

      if (result.ok) {
        beginChallenge(result.challenge);
      } else {
        setError(result.message);
      }
    } catch {
      setError("Sign in failed. Check your credentials or backend connection.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!challenge) {
      backToCredentials();
      setError("Your sign-in attempt expired. Please start again.");
      return;
    }

    if (otp.length !== 6) {
      setError("Enter the 6-digit code from your email.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const result = await verifyOtp({ challengeId: challenge.challengeId, otp });

      if (result.ok) {
        router.replace("/dashboard");
        return;
      }

      setError(result.message);

      if (result.code !== undefined && TERMINAL_CHALLENGE_CODES.has(result.code)) {
        backToCredentials();
      }
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (!challenge || cooldown > 0 || loading) {
      return;
    }

    setError("");
    setLoading(true);

    try {
      const result = await resendOtp(challenge.challengeId);

      if (result.ok) {
        beginChallenge(result.challenge);
        return;
      }

      setError(result.message);

      // The server owns the cooldown; adopt whatever it reports so the button
      // stops inviting a request that can only be refused.
      if (result.retryAfterSeconds !== undefined) {
        setCooldown(result.retryAfterSeconds);
      }

      if (result.code !== undefined && TERMINAL_CHALLENGE_CODES.has(result.code)) {
        backToCredentials();
      }
    } catch {
      setError("Could not resend the code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const displayedError = error || sessionError;
  const codeExpired = step === "otp" && secondsLeft === 0 && challenge !== null;

  return (
    <div className="w-full max-w-md">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-ink text-[22px] font-semibold leading-none text-white">
          H
        </div>
        <div>
          <p className="text-[15px] font-semibold tracking-[-0.05em]">Helix<span className="text-primary">.</span> Admin</p>
          <p className="text-xs text-muted-foreground">Store admin portal</p>
        </div>
      </div>

      <Card className="admin-glass-strong rounded-[24px] border-white/75">
        <CardHeader className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="h-4 w-4" />
            Secure sign in
          </div>
          <CardTitle className="text-2xl">
            {step === "credentials" ? "Welcome back" : "Two-step verification"}
          </CardTitle>
          <CardDescription>
            {step === "credentials"
              ? "Sign in to continue into the Helix admin workspace."
              : "A verification code has been sent to the admin inbox."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {displayedError ? (
            <div className="rounded-lg border border-[#eadfc8] bg-[#fff3df] px-3 py-2 text-sm text-[#b76e00]">
              {displayedError}
            </div>
          ) : step === "credentials" ? (
            <div className="min-h-10 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
              Sign in to connect to the admin API.
            </div>
          ) : (
            <div className="min-h-10 rounded-lg border border-[#eadfc8] bg-[#fff3df] px-3 py-2 text-sm text-[#b76e00]">
              {codeExpired
                ? "That code has expired. Resend a new one or sign in again."
                : "Enter the code from the admin inbox to finish signing in."}
            </div>
          )}

          {step === "credentials" ? (
            <form className="space-y-4" onSubmit={handleCredentialsSubmit}>
              <div className="space-y-2">
                <label className="text-sm font-medium">Email</label>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="admin@brand.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Password</label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Continue"}
              </Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handleOtpSubmit}>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="otp">
                  Verification code
                </label>
                <Input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  className="text-center text-xl tracking-[0.5em]"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {secondsLeft > 0
                    ? `The code expires in ${formatCountdown(secondsLeft)}.`
                    : "This code has expired."}
                </p>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Verifying..." : "Verify OTP"}
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    backToCredentials();
                    setError("");
                  }}
                  className="font-medium text-muted-foreground underline-offset-4 hover:underline"
                >
                  Back to sign in
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={cooldown > 0 || loading}
                  className="font-medium text-foreground underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
                </button>
              </div>
            </form>
          )}

          <p className="text-xs leading-5 text-muted-foreground">
            Signing in requires your password and a one-time code emailed to the admin
            inbox. Sessions last three hours. Customer accounts cannot access the admin
            portal.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
