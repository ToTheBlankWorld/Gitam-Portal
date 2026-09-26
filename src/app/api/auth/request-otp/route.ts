import { NextRequest, NextResponse } from "next/server";
import {
  emailRejectedMessage,
  generateOtp,
  hashOtp,
  isGitamEmail,
  normalizeEmail,
} from "@/lib/auth/otp";
import {
  checkOtpSendAllowed,
  pruneExpiredChallenges,
  requestIpFromHeaders,
} from "@/lib/auth/otp-rate-limit";
import { sendOtpEmail } from "@/lib/email/brevo";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/** How long a issued code stays valid - mirrors the copy in the email. */
export const OTP_TTL_MINUTES = 5;

/**
 * POST /api/auth/request-otp
 *
 * Body: { "email": "student@gitam.in" }
 *
 * Issues a 6-digit login code for Gitam addresses. The response never reveals
 * whether an account exists (accounts are created on first successful login,
 * so there is nothing to enumerate), never contains the code, and is generic
 * success for every valid Gitam address that passes the rate limits.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = normalizeEmail((body as { email?: unknown } | null)?.email);

    if (!email) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    if (!isGitamEmail(email)) {
      return NextResponse.json({ error: emailRejectedMessage() }, { status: 400 });
    }

    const requestIp = requestIpFromHeaders(request.headers);

    let verdict: Awaited<ReturnType<typeof checkOtpSendAllowed>>;
    try {
      verdict = await checkOtpSendAllowed(email, requestIp);
    } catch (error) {
      console.error("[Request OTP] Rate-limit check failed:", error);
      return NextResponse.json(
        { error: "Unable to send a code right now. Please try again later." },
        { status: 503 }
      );
    }

    if (!verdict.allowed) {
      const headers: Record<string, string> = {};
      if (verdict.retryAfterSeconds) {
        headers["Retry-After"] = String(verdict.retryAfterSeconds);
      }
      return NextResponse.json(
        {
          error: "Too many code requests. Please wait a bit before asking for another one.",
          retryAfterSeconds: verdict.retryAfterSeconds,
        },
        { status: 429, headers }
      );
    }

    // Any previous unconsumed challenge for this email stops being verifiable
    // the moment a new code is issued - exactly one live code per address.
    const insforge = createInsForgeServiceClient();
    const plaintextOtp = generateOtp();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000).toISOString();
    const userAgent = (request.headers.get("user-agent") || "").slice(0, 255);

    const { data: inserted, error: insertError } = await insforge.database
      .from("email_otp_challenges")
      .insert([
        {
          email,
          otp_hash: hashOtp(plaintextOtp),
          expires_at: expiresAt,
          request_ip: requestIp,
          user_agent: userAgent,
        },
      ])
      .select("id")
      .single();

    if (insertError || !inserted) {
      console.error("[Request OTP] Challenge insert failed:", insertError?.message);
      return NextResponse.json(
        { error: "Unable to send a code right now. Please try again later." },
        { status: 503 }
      );
    }

    await insforge.database
      .from("email_otp_challenges")
      .update({ consumed_at: new Date().toISOString() })
      .eq("email", email)
      .is("consumed_at", null)
      .neq("id", inserted.id);

    const delivery = await sendOtpEmail(email, plaintextOtp, OTP_TTL_MINUTES);

    if (!delivery.ok) {
      // The stored hash is worthless without the email that carries the code -
      // drop the challenge so it cannot count against the email's limits while
      // being unusable.
      await insforge.database.from("email_otp_challenges").delete().eq("id", inserted.id);

      if (delivery.failure === "not_configured") {
        return NextResponse.json(
          { error: "Email delivery is not configured. Please try again later." },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: "Could not send the email right now. Please try again shortly." },
        { status: 502 }
      );
    }

    console.log(`[Request OTP] Code sent to a ${email.split("@")[1]} address from ${requestIp}`);

    // Housekeeping is best-effort; never block the login on it.
    void pruneExpiredChallenges().catch((error) => {
      console.warn("[Request OTP] Challenge prune skipped:", error);
    });

    return NextResponse.json({
      success: true,
      message: "If this address can receive codes, one is on its way.",
      expiresInMinutes: OTP_TTL_MINUTES,
      resendCooldownSeconds: 60,
    });
  } catch (error) {
    console.error("[Request OTP] Unexpected error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
