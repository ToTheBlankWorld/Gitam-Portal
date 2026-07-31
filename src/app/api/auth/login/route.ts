import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { gapiLogin, gapiGetProfile, getStudentPhotoUrl } from "@/lib/gitam/gapi";
import { purgeLegacyAuthCookies } from "@/lib/session";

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

export async function POST(request: NextRequest) {
  try {
    const { userId, password } = await request.json();

    // Validate input
    if (!userId || !password) {
      return NextResponse.json(
        { error: "User ID and password are required" },
        { status: 400 }
      );
    }

    // Validate user ID format (digits only)
    if (!/^\d+$/.test(userId)) {
      return NextResponse.json(
        { error: "Invalid registration number format" },
        { status: 400 }
      );
    }

    // Authenticate via GAPI
    console.log("[Login] Authenticating via GAPI for:", userId);
    
    try {
      const loginResult = await gapiLogin(userId, password);
      
      if (!loginResult.success || !loginResult.session_id) {
        console.log("[Login] GAPI auth failed:", loginResult.error);
        return NextResponse.json(
          { error: loginResult.error || "Authentication failed. Please check your credentials." },
          { status: 401 }
        );
      }

      console.log("[Login] GAPI auth successful");
      
      const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";
      const cookieStore = await cookies();

      // Sweep out auth cookies from any previous name this app used, so a user
      // who never logged out stops replaying them.
      await purgeLegacyAuthCookies();

      // Store credentials for re-authentication (GAPI sessions expire quickly)
      // Credentials stored as JSON - will be encrypted with whole session
      const sessionData = {
        userId,
        studentId: userId,
        studentName: "Student",
        gapiSessionId: loginResult.session_id,
        // Store credentials as JSON (whole cookie is encrypted)
        credentials: JSON.stringify({ username: userId, password }),
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };

      // Store encrypted session
      cookieStore.set("gitamrepo_session", encrypt(JSON.stringify(sessionData), encryptionKey), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60,
        path: "/",
      });

      // Store user ID in a non-httpOnly cookie for client access
      cookieStore.set("gitamrepo_user", userId, {
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60,
        path: "/",
      });

      return NextResponse.json({
        success: true,
        student: {
          id: userId,
          name: "Student", // Name will be fetched from profile endpoint
          registrationNumber: userId,
          photoUrl: getStudentPhotoUrl(userId),
        },
      });
    } catch (gapiError) {
      console.error("[Login] GAPI Auth error:", gapiError);
      return NextResponse.json(
        { error: "Unable to connect to GITAM portal. Please try again later." },
        { status: 503 }
      );
    }
  } catch (error) {
    console.error("Login API error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
