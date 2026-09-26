import crypto from "crypto";

/**
 * Email OTP primitives for the student login flow.
 *
 * Everything here is server-side only: the plaintext OTP is generated in the
 * request-otp route, handed to Brevo, and discarded. Only the HMAC digest ever
 * touches the database. The HMAC key is derived from SESSION_SECRET with a
 * distinct context string, so a leak of one usage does not double as the other.
 */

/** Gitam domains allowed to request a login code. Kept in sync with the
 * login-form copy and the domains already present in the users table. */
export const GITAM_EMAIL_DOMAINS = ["gitam.in", "student.gitam.edu"] as const;

/** The login form's hint line, built from the same source of truth. */
export const GITAM_EMAIL_HINT = GITAM_EMAIL_DOMAINS.map((d) => `@${d}`).join(", ");

const EMAIL_SYNTAX = /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
export const OTP_LENGTH = 6;

/**
 * Trim, lowercase and syntax-check an email. Returns null when the input is
 * not a syntactically valid address - callers decide what to answer.
 */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  if (!EMAIL_SYNTAX.test(email)) return null;
  return email;
}

/** Server-side Gitam domain gate. Frontend checks are UX only. */
export function isGitamEmail(email: string): boolean {
  const domain = email.split("@")[1];
  return (GITAM_EMAIL_DOMAINS as readonly string[]).includes(domain);
}

/**
 * Uniform response for every invalid-email case so syntax errors and domain
 * rejections are indistinguishable from the outside.
 */
export function emailRejectedMessage(): string {
  return `Only Gitam email addresses (${GITAM_EMAIL_HINT}) can receive a login code.`;
}

/**
 * 6-digit OTP from the OS CSPRNG. crypto.randomInt is unbiased for this range
 * (unlike Math.random(), which must never appear anywhere near auth).
 */
export function generateOtp(): string {
  return crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
}

/**
 * HMAC-SHA256 of the OTP, domain-separated from the session-cookie usage of
 * SESSION_SECRET. Stored in email_otp_challenges.otp_hash (64 hex chars).
 */
export function hashOtp(otp: string): string {
  const secret = process.env.SESSION_SECRET || "default-key-change-this";
  return crypto.createHmac("sha256", secret).update(`gitamrepo-otp:${otp}`).digest("hex");
}

/** Constant-time comparison of a submitted OTP against a stored hash. */
export function otpMatches(submitted: string, storedHash: string): boolean {
  const submittedHash = hashOtp(submitted);
  const a = Buffer.from(submittedHash, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Cheap shape check before touching the database. Malformed input must not
 * burn one of the challenge's attempt slots (that would let anyone who knows
 * an email is mid-login lock the challenge with garbage submissions). */
export function isWellFormedOtp(otp: unknown): otp is string {
  return typeof otp === "string" && new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp);
}
