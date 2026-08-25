import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decryptCookieValue, encryptCookieValue } from "@/lib/session";

/**
 * First-party mirror of the InsForge auth session.
 *
 * InsForge keeps the access token in memory and the refresh token in a cookie
 * on its own domain. From a deployed origin (vercel.app, a custom domain) that
 * cookie is third-party, so Safari's ITP and Chrome's third-party cookie
 * blocking drop it - POST /api/auth/refresh then returns 401 and every page
 * after /auth/callback looks signed out. It works on localhost only because dev
 * browsers are laxer and older sign-ins left a token in localStorage.
 *
 * /auth/callback posts its access token here while it still has one. We verify
 * that token against InsForge and mirror the identity into a first-party
 * httpOnly cookie, which no browser treats as third-party.
 */

const AUTH_COOKIE = "gitamrepo_auth";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

interface AuthCookiePayload {
  email: string;
  fullName: string;
  photoUrl: string;
  expiresAt: number;
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: MAX_AGE_SECONDS,
    path: "/",
  };
}

/** Ask InsForge who this access token belongs to. Never trust the client. */
async function verifyAccessToken(
  accessToken: string
): Promise<Omit<AuthCookiePayload, "expiresAt"> | null> {
  const baseUrl = process.env.NEXT_PUBLIC_INSFORGE_URL;

  if (!baseUrl) {
    console.error("[Auth Session] NEXT_PUBLIC_INSFORGE_URL is not set");
    return null;
  }

  const response = await fetch(`${baseUrl}/api/auth/sessions/current`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!response.ok) {
    console.warn("[Auth Session] Token rejected by InsForge:", response.status);
    return null;
  }

  const body = await response.json();
  const user = body?.user ?? body?.data?.user ?? body;
  const email: string | undefined = user?.email;

  if (!email) {
    console.warn("[Auth Session] InsForge returned no email for this token");
    return null;
  }

  return {
    email,
    fullName: user?.profile?.name || email.split("@")[0],
    photoUrl: user?.profile?.avatar_url || "",
  };
}

/** Mint the first-party cookie from a freshly minted InsForge access token. */
export async function POST(request: NextRequest) {
  try {
    const { accessToken } = await request.json();

    if (!accessToken || typeof accessToken !== "string") {
      return NextResponse.json({ error: "Access token is required" }, { status: 400 });
    }

    const user = await verifyAccessToken(accessToken);

    if (!user) {
      return NextResponse.json({ error: "Invalid access token" }, { status: 401 });
    }

    const payload: AuthCookiePayload = {
      ...user,
      expiresAt: Date.now() + MAX_AGE_SECONDS * 1000,
    };

    const cookieStore = await cookies();
    cookieStore.set(
      AUTH_COOKIE,
      encryptCookieValue(JSON.stringify(payload)),
      cookieOptions()
    );

    console.log("[Auth Session] Mirrored session for:", user.email);

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("[Auth Session] POST error:", error);
    return NextResponse.json({ error: "Failed to store session" }, { status: 500 });
  }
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

/** Sign-out path. */
export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
  return NextResponse.json({ success: true });
}
