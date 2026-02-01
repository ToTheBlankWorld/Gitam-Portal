import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";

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
    const { regdno, email } = await request.json();

    if (!regdno || !email) {
      return NextResponse.json(
        { error: "Registration number and email are required" },
        { status: 400 }
      );
    }

    // Validate registration number format (10 digits)
    if (!/^\d{10}$/.test(regdno)) {
      return NextResponse.json(
        { error: "Invalid registration number format" },
        { status: 400 }
      );
    }

    // Store user info in cookies for compatibility with existing code
    const cookieStore = await cookies();
    const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";
    
    // Create session data similar to old login flow
    const sessionData = {
      userId: regdno,
      studentId: regdno,
      studentName: "Student",
      email: email,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };

    // Store encrypted session cookie (required by dashboard)
    cookieStore.set("chitti_session", encrypt(JSON.stringify(sessionData), encryptionKey), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    // Store user ID in a non-httpOnly cookie for client access
    cookieStore.set("chitti_user", regdno, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    // Store email for reference
    cookieStore.set("chitti_email", email, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    console.log("[Auth Callback] Session created for:", regdno);

    return NextResponse.json({
      success: true,
      student: {
        id: regdno,
        registrationNumber: regdno,
        email: email,
      },
    });
  } catch (error) {
    console.error("[Auth Callback] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
