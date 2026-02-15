import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import crypto from "crypto";

/**
 * POST /api/auth/qr/generate
 * Generates a new one-time QR login token
 * Token expires in 5 minutes if not used
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Clean up expired tokens (run every time a new token is generated)
    console.log("[QR Generate] Cleaning up expired tokens...");
    await supabase
      .from("qr_login_tokens")
      .delete()
      .lt("expires_at", new Date().toISOString());

    // Generate cryptographically secure 12-char token
    const token = crypto.randomBytes(6).toString("hex");

    console.log("[QR Generate] Creating token:", token.substring(0, 8) + "...");

    // Store token in database with pending status
    const { data, error } = await supabase
      .from("qr_login_tokens")
      .insert({
        token,
        status: "pending",
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      })
      .select()
      .single();

    if (error || !data) {
      console.error("[QR Generate] Database error:", error);
      return NextResponse.json(
        { error: "Failed to create QR token" },
        { status: 500 }
      );
    }

    // Generate QR payload URL (mobile will scan this)
    // Priority: NEXT_PUBLIC_APP_URL > x-forwarded headers > Host header
    let appUrl: string;
    
    if (process.env.NEXT_PUBLIC_APP_URL) {
      appUrl = process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, ""); // Remove trailing slash
      console.log("[QR Generate] Using NEXT_PUBLIC_APP_URL:", appUrl);
    } else {
      const headersList = await headers();
      const host = headersList.get("x-forwarded-host") || headersList.get("host") || "localhost:3000";
      const protocol = headersList.get("x-forwarded-proto") || "http";
      appUrl = `${protocol}://${host}`;
      console.log("[QR Generate] Using request headers:", appUrl);
    }
    
    const qrPayload = `${appUrl}/auth/qr-login?token=${token}`;
    console.log("[QR Generate] Final QR Payload URL:", qrPayload);

    console.log("[QR Generate] Token created successfully:", {
      token: token.substring(0, 8) + "...",
      expiresAt: data.expires_at,
    });

    return NextResponse.json({
      token,
      qrPayload,
      expiresAt: data.expires_at,
    });
  } catch (error) {
    console.error("[QR Generate] Error:", error);
    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    );
  }
}
