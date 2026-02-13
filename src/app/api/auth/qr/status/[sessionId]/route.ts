import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET: Check if QR session has been verified
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const supabase = await createClient();

    console.log("[QR Status GET]", {
      sessionId: sessionId.substring(0, 10) + "...",
    });

    // Check if session exists in qr_sessions table
    const { data, error } = await supabase
      .from("qr_sessions")
      .select("*")
      .eq("session_id", sessionId)
      .single();

    if (error || !data) {
      console.log("[QR Status GET] Session not found");
      return NextResponse.json({
        isVerified: false,
        message: "Session not found",
      });
    }

    // Check expiration (10 minutes)
    const createdAt = new Date(data.created_at).getTime();
    if (Date.now() - createdAt > 10 * 60 * 1000) {
      await supabase.from("qr_sessions").delete().eq("session_id", sessionId);
      return NextResponse.json({ isVerified: false });
    }

    console.log("[QR Status GET] Session found:", {
      isVerified: data.is_verified,
      userEmail: data.user_email,
    });

    return NextResponse.json({
      isVerified: data.is_verified,
      userEmail: data.user_email,
      session: data.session_data,
    });
  } catch (error) {
    console.error("[QR Status GET] Error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/**
 * POST: Store verification result
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const body = await request.json();
    const supabase = await createClient();

    console.log("[QR Status POST] Storing:", {
      sessionId: sessionId.substring(0, 10) + "...",
      userEmail: body.userEmail,
      hasSession: !!body.session,
    });

    const { error } = await supabase.from("qr_sessions").insert({
      session_id: sessionId,
      is_verified: true,
      user_email: body.userEmail,
      session_data: body.session,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error("[QR Status POST] Storage error:", error);
      return NextResponse.json({ error: "Failed to store session" }, { status: 500 });
    }

    console.log("[QR Status POST] Stored successfully");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[QR Status POST] Error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
