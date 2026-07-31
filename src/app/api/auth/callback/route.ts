import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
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
    console.log("[Auth Callback] 🚀 Request received");
    const { regdno, email, fullName } = await request.json();
    console.log("[Auth Callback] Request params - regdno:", regdno, "| email:", email);

    if (!regdno || !email) {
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

    // Initialize InsForge admin client
    const insforge = createInsForgeServiceClient();

    // Check user's role from users table by email
    console.log("[Auth Callback] Checking if user exists in users table:", email);
    
    const { data: userRecord, error: userFetchError } = await insforge.database
      .from("users")
      .select("id, email, role, is_banned, login_count, first_login")
      .eq("email", email)
      .single();

    if (userFetchError && !userFetchError.message?.includes("no rows")) {
      console.error("[Auth Callback] Error fetching user from users table:", userFetchError.message);
    }

    let userRole = "user";
    let isBanned = false;

    // If user doesn't exist in users table, create them
    if (!userRecord) {
      console.log("[Auth Callback] User not found, creating new record:", email);
      
      const { data: newUser, error: insertError } = await insforge.database
        .from("users")
        .insert({
          email: email,
          full_name: fullName || null,
          role: "user",
          is_banned: false,
          first_login: new Date().toISOString(),
          last_login: new Date().toISOString(),
          login_count: 1,
        })
        .select("id, email, role, is_banned, first_login, last_login, login_count")
        .single();

      if (insertError) {
        console.error("[Auth Callback] Error creating user:", insertError.message, "Details:", insertError);
        userRole = "user";
        isBanned = false;
      } else {
        console.log("[Auth Callback] New user created:", email);
        userRole = newUser?.role || "user";
        isBanned = newUser?.is_banned || false;
      }
    } else {
      console.log("[Auth Callback] User found in database:", email);
      userRole = userRecord.role || "user";
      isBanned = userRecord.is_banned || false;

      // Update last_login and increment login_count
      const updateData: any = {
        last_login: new Date().toISOString(),
        login_count: (userRecord as any).login_count ? (userRecord as any).login_count + 1 : 1,
      };

      if (!(userRecord as any).first_login) {
        updateData.first_login = new Date().toISOString();
      }

      const { error: updateError } = await insforge.database
        .from("users")
        .update(updateData)
        .eq("email", email);

      if (updateError) {
        console.error("[Auth Callback] Error updating login stats:", updateError.message);
      } else {
        console.log("[Auth Callback] Updated login stats for:", email);
      }
    }

    console.log("[Auth Callback] User role found:", userRole, "| is_banned:", isBanned);

    // Store user info in cookies for compatibility with existing code
    const cookieStore = await cookies();
    const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";

    // Sweep out auth cookies from any previous name this app used.
    await purgeLegacyAuthCookies();

    // Create session data
    const sessionData = {
      userId: regdno,
      studentId: regdno,
      studentName: fullName || "Student",
      email: email,
      role: userRole,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };

    // Store encrypted session cookie (required by dashboard)
    cookieStore.set("gitamrepo_session", encrypt(JSON.stringify(sessionData), encryptionKey), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    // Store user ID in a non-httpOnly cookie for client access
    cookieStore.set("gitamrepo_user", regdno, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    // Store email for reference
    cookieStore.set("gitamrepo_email", email, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    console.log("[Auth Callback] Session created for:", regdno);

    const responseBody = {
      success: true,
      role: userRole,
      is_banned: isBanned,
      student: {
        id: regdno,
        registrationNumber: regdno,
        email: email,
      },
    };

    console.log("[Auth Callback] Sending success response:", JSON.stringify(responseBody));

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
