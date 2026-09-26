import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { decryptCookieValue, purgeLegacyAuthCookies } from "@/lib/session";
import { ensureGitamUser } from "@/lib/auth/ensure-user";
import { normalizeEmail } from "@/lib/auth/otp";

// Encryption helper for storing sensitive data
function encrypt(text: string, key: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(
    "aes-256-cbc",
    Buffer.from(key.padEnd(32, "0").slice(0, 32)),
    iv
  );
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return iv.toString("hex") + ":" + encrypted;
}

interface IdentityCookiePayload {
  email: string;
  fullName: string;
  photoUrl: string;
  expiresAt: number;
}

/**
 * Reads the first-party identity cookie minted by /api/auth/verify-otp after a
 * successful OTP check. This is what keeps the registration-number step from
 * being usable by unauthenticated callers: the email attached to the created
 * session is the one the student proved ownership of, never a value posted
 * from the browser.
 */
function readVerifiedIdentity(cookieStore: Awaited<ReturnType<typeof cookies>>): IdentityCookiePayload | null {
  const raw = cookieStore.get("gitamrepo_auth")?.value;
  if (!raw) return null;

  try {
    const payload = JSON.parse(decryptCookieValue(raw)) as IdentityCookiePayload;
    if (!payload.email || payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const { regdno, email: postedEmail, fullName } = await request.json();

    if (!regdno) {
      return NextResponse.json(
        { error: "Registration number and email are required" },
        { status: 400 }
      );
    }

    // Validate registration number format (alphanumeric)
    if (!/^[a-zA-Z0-9]+$/.test(regdno)) {
      return NextResponse.json(
        { error: "Invalid registration number format" },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const identity = readVerifiedIdentity(cookieStore);

    if (!identity) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in again." },
        { status: 401 }
      );
    }

    // The session email is decided by the verified identity, never by the
    // request body. A body email that disagrees with it means a stale or
    // tampered client - reject rather than silently switching accounts.
    const verifiedEmail = normalizeEmail(identity.email);
    if (!verifiedEmail) {
      return NextResponse.json(
        { error: "Session identity is invalid. Please log in again." },
        { status: 401 }
      );
    }
    if (postedEmail && normalizeEmail(postedEmail) !== verifiedEmail) {
      return NextResponse.json(
        { error: "Signed-in email does not match this request. Please log in again." },
        { status: 403 }
      );
    }

    // Resolve or create the user record; role and ban state come from the
    // database only.
    const user = await ensureGitamUser(
      verifiedEmail,
      typeof fullName === "string" && fullName.trim() ? fullName.trim() : identity.fullName
    );

    if (user.isBanned) {
      // No session cookies for banned accounts - being banned must hold up
      // server-side, not only in the UI toast.
      console.log("[Auth Callback] Blocked login for banned account");
      return NextResponse.json({
        success: true,
        role: user.role,
        is_banned: true,
        student: null,
      });
    }

    // Sweep out auth cookies from any previous name this app used.
    await purgeLegacyAuthCookies();

    // Create session data. Absolute 24-hour lifetime: expiresAt is fixed at
    // creation, so the session dies at this instant regardless of activity -
    // server time decides, getSession() re-checks it on every request.
    const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
    const sessionData = {
      userId: regdno,
      studentId: regdno,
      studentName: user.fullName || "Student",
      email: verifiedEmail,
      role: user.role,
      issuedAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    };

    // Store encrypted session cookie (required by dashboard)
    cookieStore.set("gitamrepo_session", encrypt(JSON.stringify(sessionData), process.env.SESSION_SECRET || "default-key-change-this"), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_TTL_MS / 1000,
      path: "/",
    });

    // Store user ID in a non-httpOnly cookie for client access - same 24-hour
    // lifetime so it never outlives the session it belongs to.
    cookieStore.set("gitamrepo_user", regdno, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_TTL_MS / 1000,
      path: "/",
    });

    console.log("[Auth Callback] Session created for:", regdno);

    const responseBody = {
      success: true,
      role: user.role,
      is_banned: false,
      student: {
        id: regdno,
        registrationNumber: regdno,
        email: verifiedEmail,
      },
    };

    return NextResponse.json(responseBody);
  } catch (error) {
    console.error("[Auth Callback] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    console.error("[Auth Callback] Error message:", errorMessage);
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
