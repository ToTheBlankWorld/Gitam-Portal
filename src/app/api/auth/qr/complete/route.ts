import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/auth/qr/complete
 * Called by mobile after successful Google authentication
 * Updates token status to "completed" and stores session
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    const { token, session } = body;

    console.log("[QR Complete] Completing login for token:", token.substring(0, 8) + "...");

    if (!token || !session) {
      console.error("[QR Complete] Missing token or session");
      return NextResponse.json(
        { error: "Missing token or session" },
        { status: 400 }
      );
    }

    // Extract email and validate GITAM domain
    const userEmail = session.user?.email;
    if (!userEmail) {
      console.error("[QR Complete] No email in session");
      return NextResponse.json(
        { error: "No email in session" },
        { status: 400 }
      );
    }

    // Validate GITAM email domain
    const isValidDomain = userEmail.endsWith("@gitam.in") || 
                          userEmail.endsWith("@student.gitam.edu");

    if (!isValidDomain) {
      console.error("[QR Complete] Invalid email domain:", userEmail);
      return NextResponse.json(
        { error: "Only GITAM email addresses are allowed" },
        { status: 403 }
      );
    }

    console.log("[QR Complete] Valid GITAM email:", userEmail);

    // Update token status to completed with session data
    const { data, error } = await supabase
      .from("qr_login_tokens")
      .update({
        status: "completed",
        user_email: userEmail,
        google_session: session,
      })
      .eq("token", token)
      .select()
      .single();

    if (error || !data) {
      console.error("[QR Complete] Failed to update token:", error);
      return NextResponse.json(
        { error: "Failed to complete authentication" },
        { status: 500 }
      );
    }

    console.log("[QR Complete] Authentication completed successfully");

    return NextResponse.json({
      success: true,
      message: "Authentication completed. You can close this window.",
    });
  } catch (error) {
    console.error("[QR Complete] Error:", error);
    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    );
  }
}
