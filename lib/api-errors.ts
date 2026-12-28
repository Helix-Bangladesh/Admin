/**
 * Turns a thrown error / failed response into one display string.
 *
 * The backend returns two error shapes, and they used to be rendered
 * inconsistently across the admin app:
 *
 *  - Mongoose-era:       400 { success: false, message: 'Validation failed',
 *                               errors: ['Email invalid'] }
 *  - Zod-era (P0-3.3+):  400 { success: false, message: 'Validation failed',
 *                               errors: [{ path: 'body.email', message: 'Required' }] }
 *
 * Reading only `message` therefore showed the content-free **"Validation failed"**,
 * and `errors?.join(', ')` printed **`[object Object]`**. This handles both, and
 * still prefers a specific backend message when one is sent (409s, 404s, rate
 * limits), because those are already human-readable.
 *
 * Casts are in the style already used in `lib/inventory.ts` — this app has no `any`.
 */

type ApiErrorPayload = {
    message?: unknown;
    errors?: unknown;
    /** Stable machine code some refusals carry (the security check's, today). */
    code?: unknown;
    /** Seconds until a 429 bucket refills, when the API supplies it. */
    retryAfterSeconds?: unknown;
};

/**
 * The API's security-check refusals (`TURNSTILE_MISSING` / `TURNSTILE_FAILED`).
 *
 * Rendered as one reassuring, actionable sentence instead of the API's terse
 * "Security check required" / "Security check failed": nothing was mistyped, the
 * widget is already fetching a fresh challenge, and the only thing left to do is
 * sign in again. Deliberately says "try again" rather than "retrying" — nothing
 * retries by itself. Kept identical to the storefront's copy.
 */
const TURNSTILE_REFUSAL_CODES = new Set(["TURNSTILE_MISSING", "TURNSTILE_FAILED"]);
const TURNSTILE_REFUSAL_MESSAGE = "Quick security check — please try again.";

/** Reads `error.response.data` without assuming it is an object. */
const readApiErrorPayload = (error: unknown): ApiErrorPayload | undefined => {
    const response = (error as { response?: { data?: unknown } } | undefined)?.response;
    const data = response?.data;

    return data && typeof data === "object" ? (data as ApiErrorPayload) : undefined;
};

/** Empty and whitespace-only strings count as "no message". */
const readMessage = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() !== "" ? value : undefined;

/** `[{ path, message }]` and `['message']` both collapse to a readable string. */
const readErrorDetails = (errors: unknown): string | undefined => {
    if (!Array.isArray(errors)) {
        return undefined;
    }

    const details = (errors as unknown[])
        .map((entry) =>
            typeof entry === "string"
                ? entry
                : readMessage((entry as { message?: unknown } | undefined)?.message) ?? "",
        )
        .filter(Boolean);

    return details.length > 0 ? details.join(", ") : undefined;
};

/**
 * @param error    anything thrown, usually an Axios error
 * @param fallback shown when nothing usable can be extracted
 */
export function formatApiError(error: unknown, fallback = "Something went wrong"): string {
    const data = readApiErrorPayload(error);

    if (!data) {
        // No response body: a network failure, timeout or cancellation. The thrown
        // Error's own message ("timeout of 5000ms exceeded") is the only context left.
        return readMessage((error as { message?: unknown } | undefined)?.message) ?? fallback;
    }

    const message = readMessage(data.message);

    if (TURNSTILE_REFUSAL_CODES.has(String(data.code))) {
        return TURNSTILE_REFUSAL_MESSAGE;
    }

    // "Validation failed" is the generic envelope wrapper, so the real detail is in
    // `errors` — don't stop at the wrapper.
    if (message !== undefined && message !== "Validation failed") {
        return message;
    }

    return readErrorDetails(data.errors) ?? message ?? fallback;
}

/**
 * The stable machine code a refusal carries, when there is one.
 *
 * The admin OTP endpoints answer with codes like `OTP_EXPIRED` so the sign-in
 * screen can send the operator back to the password step instead of leaving them
 * retyping a code that can no longer work. Prose is never parsed.
 */
export function readApiErrorCode(error: unknown): string | undefined {
    return readMessage(readApiErrorPayload(error)?.code);
}

/**
 * Seconds until a rate-limit bucket refills, from a 429 body.
 *
 * Used only to size the resend countdown; the server enforces the same window
 * regardless of what the UI does with this number.
 */
export function readRetryAfterSeconds(error: unknown): number | undefined {
    const value = readApiErrorPayload(error)?.retryAfterSeconds;

    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}
