import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/auth/qr/token/[token]
 * Check if QR token is completed by mobile
 * Called by desktop polling
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const supabase = await createClient();

    console.log("[QR Token Check] Polling token:", token.substring(0, 6) + "...");

    // Get token from database
    const { data, error } = await supabase
      .from("qr_login_tokens")
      .select("*")
      .eq("token", token)
      .single();

    if (error || !data) {
      console.log("[QR Token Check] Token not found");
      return NextResponse.json({
        status: "not_found",
        isCompleted: false,
      });
    }

    // Check if token expired
    const expiresAt = new Date(data.expires_at).getTime();
    if (Date.now() > expiresAt) {
      console.log("[QR Token Check] Token expired");
      // Mark as expired
      await supabase
        .from("qr_login_tokens")
        .update({ status: "expired" })
        .eq("token", token);
      
      return NextResponse.json({
        status: "expired",
        isCompleted: false,
      });
    }

    console.log("[QR Token Check] Token status:", data.status);

    if (data.status === "completed") {
      return NextResponse.json({
        status: "completed",
        isCompleted: true,
        session: data.google_session,
        userEmail: data.user_email,
      });
    }

    return NextResponse.json({
      status: "pending",
      isCompleted: false,
    });
  } catch (error) {
    console.error("[QR Token Check] Error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
