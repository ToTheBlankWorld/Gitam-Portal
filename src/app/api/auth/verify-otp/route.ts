import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { encryptCookieValue } from "@/lib/session";
import {
  emailRejectedMessage,
  isGitamEmail,
  normalizeEmail,
  OTP_LENGTH,
  otpMatches,
} from "@/lib/auth/otp";
import { ensureGitamUser } from "@/lib/auth/ensure-user";

/**
 * POST /api/auth/verify-otp
 *
 * Body: { "email": "student@gitam.in", "otp": "123456" }
 *
 * Verifies the code against the latest challenge for this email, marks it
 * consumed (single-use), resolves or creates the Gitam-LoL user, and mints the
 * first-party identity cookie (`gitamrepo_auth`) that the registration-number
 * step requires. Roles and ban state come from the users table - never from
 * the client.
 */

const MAX_ATTEMPTS = 5;
/** The OTP proof of ownership is only good for the same absolute 24-hour
 * window as the dashboard session it mints - after that, a new OTP is
 * required. (This is the session lifetime, NOT the 5-minute OTP code TTL.) */
const IDENTITY_COOKIE_MAX_AGE_SECONDS = 24 * 60 * 60;

/** One message for every non-active-challenge outcome (no challenge, consumed,
 * expired, replayed) so probes cannot distinguish between them. */
const GENERIC_INVALID = "Invalid or expired verification code.";
const TOO_MANY_ATTEMPTS = "Too many incorrect attempts. Please request a new code.";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = normalizeEmail((body as { email?: unknown } | null)?.email);
    const otp = (body as { otp?: unknown } | null)?.otp;

    if (!email || !isGitamEmail(email)) {
      return NextResponse.json({ error: emailRejectedMessage() }, { status: 400 });
    }

    // Malformed input is rejected WITHOUT burning an attempt - otherwise
    // garbage submissions could lock out a genuine mid-login user.
    if (typeof otp !== "string" || otp.trim().length !== OTP_LENGTH) {
      return NextResponse.json({ error: GENERIC_INVALID }, { status: 401 });
    }
    const submittedOtp = otp.trim();

    const insforge = createInsForgeServiceClient();

    const { data: challenge, error: challengeError } = await insforge.database
      .from("email_otp_challenges")
      .select("id, otp_hash, expires_at, attempts, consumed_at")
      .eq("email", email)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (challengeError || !challenge) {
      return NextResponse.json({ error: GENERIC_INVALID }, { status: 401 });
    }

    if (challenge.consumed_at) {
      return NextResponse.json({ error: GENERIC_INVALID }, { status: 401 });
    }

    if (new Date(challenge.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: GENERIC_INVALID }, { status: 401 });
    }

    if ((challenge.attempts ?? 0) >= MAX_ATTEMPTS) {
      // Hard-stop the challenge so further guesses do no good at all.
      await insforge.database
        .from("email_otp_challenges")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", challenge.id);
      return NextResponse.json({ error: TOO_MANY_ATTEMPTS }, { status: 401 });
    }

    if (!otpMatches(submittedOtp, challenge.otp_hash)) {
      const attempts = (challenge.attempts ?? 0) + 1;
      const invalidate = attempts >= MAX_ATTEMPTS;
      await insforge.database
        .from("email_otp_challenges")
        .update({
          attempts,
          ...(invalidate ? { consumed_at: new Date().toISOString() } : {}),
        })
        .eq("id", challenge.id);
      console.log(
        `[Verify OTP] Wrong code for ${email.split("@")[1]} address (attempt ${attempts}${invalidate ? ", challenge invalidated" : ""})`
      );
      return NextResponse.json(
        { error: invalidate ? TOO_MANY_ATTEMPTS : GENERIC_INVALID },
        { status: 401 }
      );
    }

    // Single-use consumption must be conditional: if the row already carries a
    // consumed_at, another request got here first (replay/race) and this one
    // must not mint an identity.
    const nowIso = new Date().toISOString();
    const { data: consumed } = await insforge.database
      .from("email_otp_challenges")
      .update({ consumed_at: nowIso })
      .eq("id", challenge.id)
      .is("consumed_at", null)
      .select("id");

    if (!consumed || consumed.length === 0) {
      return NextResponse.json({ error: GENERIC_INVALID }, { status: 401 });
    }

    const user = await ensureGitamUser(email, email.split("@")[0]);

    if (user.isBanned) {
      // Blocked server-side: no identity cookie, so the registration-number
      // step cannot mint a dashboard session for this account.
      console.log(`[Verify OTP] Banned user attempted login: role=${user.role}`);
      return NextResponse.json({
        success: true,
        isBanned: true,
        role: user.role,
        user: { email },
      });
    }

    const cookieStore = await cookies();
    const identityPayload = {
      email,
      fullName: user.fullName || email.split("@")[0],
      photoUrl: "",
      expiresAt: Date.now() + IDENTITY_COOKIE_MAX_AGE_SECONDS * 1000,
    };

    cookieStore.set(
      "gitamrepo_auth",
      encryptCookieValue(JSON.stringify(identityPayload)),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: IDENTITY_COOKIE_MAX_AGE_SECONDS,
        path: "/",
      }
    );

    console.log(`[Verify OTP] Identity established for a ${email.split("@")[1]} address (role: ${user.role})`);

    return NextResponse.json({
      success: true,
      isBanned: false,
      role: user.role,
      user: { email, fullName: identityPayload.fullName },
    });
  } catch (error) {
    console.error("[Verify OTP] Unexpected error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
