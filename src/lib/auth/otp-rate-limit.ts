import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Rate limits for the email OTP flow.
 *
 * Brevo's free plan delivers 300 emails/day, and the OTP flow is the only thing
 * that spends that budget, so every limit here exists to stop one actor from
 * draining it. Counting happens against email_otp_challenges itself (the same
 * rows the flow already writes), which keeps the limits correct across
 * serverless instances - an in-memory counter would reset on every cold start.
 *
 * On a database error the check fails CLOSED: if we cannot count, we do not
 * spend an email. The flow needs the database for the challenge row anyway, so
 * failing open would only delay the inevitable.
 */

const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_HOURLY_LIMIT = 5;
const EMAIL_DAILY_LIMIT = 10;
const IP_HOURLY_LIMIT = 15;
const IP_DAILY_LIMIT = 40;
/** Hard ceiling under Brevo's 300/day so transactional retries and other
 * senders keep headroom. */
const GLOBAL_DAILY_LIMIT = 200;

export interface OtpRequestVerdict {
  allowed: boolean;
  /** Seconds until the same email may request again - set only for cooldown. */
  retryAfterSeconds?: number;
}

function hourAgoIso(): string {
  return new Date(Date.now() - 60 * 60 * 1000).toISOString();
}

function dayAgoIso(): string {
  return new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
}

async function countChallenges(where: {
  email?: string;
  requestIp?: string;
  sinceIso: string;
}): Promise<number> {
  const insforge = createInsForgeServiceClient();
  let query = insforge.database
    .from("email_otp_challenges")
    .select("id", { count: "exact" })
    .gte("created_at", where.sinceIso);

  if (where.email) query = query.eq("email", where.email);
  if (where.requestIp) query = query.eq("request_ip", where.requestIp);

  const { count, error } = await query;

  if (error) throw new Error(`OTP rate-limit count failed: ${error.message}`);
  return count ?? 0;
}

/** Timestamp of the most recent challenge for this email, or null. */
async function lastRequestAt(email: string): Promise<string | null> {
  const insforge = createInsForgeServiceClient();
  const { data, error } = await insforge.database
    .from("email_otp_challenges")
    .select("created_at")
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) throw new Error(`OTP cooldown lookup failed: ${error.message}`);
  return data?.[0]?.created_at ?? null;
}

/**
 * Decide whether an OTP email may be sent to `email` from `requestIp`.
 * Throws on database failure - the route converts that into a generic 503
 * rather than silently spending the email budget.
 */
export async function checkOtpSendAllowed(
  email: string,
  requestIp: string
): Promise<OtpRequestVerdict> {
  const last = await lastRequestAt(email);
  if (last) {
    const elapsed = Date.now() - new Date(last).getTime();
    if (elapsed < RESEND_COOLDOWN_SECONDS * 1000) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((RESEND_COOLDOWN_SECONDS * 1000 - elapsed) / 1000)),
      };
    }
  }

  const [emailHour, emailDay, ipHour, ipDay, globalDay] = await Promise.all([
    countChallenges({ email, sinceIso: hourAgoIso() }),
    countChallenges({ email, sinceIso: dayAgoIso() }),
    countChallenges({ requestIp, sinceIso: hourAgoIso() }),
    countChallenges({ requestIp, sinceIso: dayAgoIso() }),
    countChallenges({ sinceIso: dayAgoIso() }),
  ]);

  if (emailHour >= EMAIL_HOURLY_LIMIT) return { allowed: false };
  if (emailDay >= EMAIL_DAILY_LIMIT) return { allowed: false };
  if (ipHour >= IP_HOURLY_LIMIT) return { allowed: false };
  if (ipDay >= IP_DAILY_LIMIT) return { allowed: false };
  if (globalDay >= GLOBAL_DAILY_LIMIT) return { allowed: false };

  return { allowed: true };
}

/** Housekeeping: challenges older than two days are pure dead weight (their
 * codes expired long ago); drop them so the tables and counts stay small. */
export async function pruneExpiredChallenges(): Promise<void> {
  const cutoff = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const insforge = createInsForgeServiceClient();
  await insforge.database
    .from("email_otp_challenges")
    .delete()
    .lt("created_at", cutoff);
}

/**
 * Best-effort client IP from proxy headers. On Vercel the left-most
 * x-forwarded-for entry is the client; truncate defensively since this value
 * is stored in the database.
 */
export function requestIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "unknown";
  return ip.slice(0, 64);
}
