import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decryptCookieValue } from "@/lib/session";

/**
 * First-party identity session.
 *
 * The identity cookie (`gitamrepo_auth`) is minted by /api/auth/verify-otp
 * after a successful email OTP check. It is httpOnly, encrypted with the
 * session secret, and first-party by construction - no third-party cookie
 * blocking can drop it, which is why the login flow no longer depends on an
 * external OAuth provider's cookies.
 */

const AUTH_COOKIE = "gitamrepo_auth";

interface AuthCookiePayload {
  email: string;
  fullName: string;
  photoUrl: string;
  expiresAt: number;
}

/** Read the identity back. This is what survives a full page load. */
export async function GET() {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(AUTH_COOKIE)?.value;

    if (!raw) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const payload = JSON.parse(decryptCookieValue(raw)) as AuthCookiePayload;

    if (!payload.email || payload.expiresAt < Date.now()) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    return NextResponse.json({
      user: {
        email: payload.email,
        fullName: payload.fullName,
        photoUrl: payload.photoUrl,
      },
    });
  } catch (error) {
    console.error("[Auth Session] GET error:", error);
    return NextResponse.json({ user: null }, { status: 401 });
  }
}

/** Sign-out path for the identity cookie. */
export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
  return NextResponse.json({ success: true });
}
