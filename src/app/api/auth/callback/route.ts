import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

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
    const { regdno, email, fullName } = await request.json();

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

    // Initialize Supabase admin client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if user exists in users table
    console.log("[Auth Callback] Checking if user exists in database:", email);
    
    const { data: existingUser, error: fetchError } = await supabase
      .from("users")
      .select("*")
      .eq("email", email)
      .single();

    if (fetchError && fetchError.code !== "PGRST116") {
      console.error("[Auth Callback] Error fetching user:", fetchError);
    }

    let isFirstLogin = !existingUser;

    if (existingUser) {
      // Update existing user's login info
      console.log("[Auth Callback] User exists, updating login info");
      
      const { error: updateError } = await supabase
        .from("users")
        .update({
          full_name: fullName || existingUser.full_name,
          last_login: new Date().toISOString(),
          login_count: (existingUser.login_count || 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("email", email);

      if (updateError) {
        console.error("[Auth Callback] Error updating user:", updateError);
      }
    } else {
      // Create new user record (first login)
      console.log("[Auth Callback] First login, creating new user record");
      
      const newUserData = {
        email,
        full_name: fullName || null,
        role: "user", // Default role for new users
        login_count: 1,
        first_login: new Date().toISOString(),
        last_login: new Date().toISOString(),
      };

      console.log("[Auth Callback] Inserting data:", newUserData);

      const { data: insertData, error: insertError } = await supabase
        .from("users")
        .insert([newUserData])
        .select();

      if (insertError) {
        console.error("[Auth Callback] ❌ Error creating user:", insertError);
        console.error("[Auth Callback] Error code:", insertError.code);
        console.error("[Auth Callback] Error message:", insertError.message);
        console.error("[Auth Callback] Error details:", insertError);
        // Throw error so it gets caught by outer try-catch
        throw new Error(`Failed to create user: ${insertError.message}`);
      } else {
        console.log("[Auth Callback] ✅ User created successfully:", insertData);
      }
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
      role: existingUser?.role || "user", // Include user role
      isFirstLogin,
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

    console.log("[Auth Callback] Session created for:", regdno, "| First login:", isFirstLogin);

    return NextResponse.json({
      success: true,
      isFirstLogin,
      role: existingUser?.role || "user", // Return user role
      is_banned: existingUser?.is_banned || false, // Return ban status
      student: {
        id: regdno,
        registrationNumber: regdno,
        email: email,
      },
    });
  } catch (error) {
    console.error("[Auth Callback] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    console.error("[Auth Callback] Error message:", errorMessage);
    return NextResponse.json(
      { error: errorMessage, details: error },
      { status: 500 }
    );
  }
}
