import { NextRequest, NextResponse } from "next/server";

// Simple in-memory store with proper error handling
const qrSessions = new Map<
  string,
  {
    isVerified: boolean;
    userEmail: string;
    session?: {
      access_token: string;
      refresh_token: string;
      user: any;
    };
    timestamp: number;
  }
>();

/**
 * GET: Check if QR session has been verified
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const session = qrSessions.get(sessionId);

    console.log("[QR Status GET]", {
      sessionId: sessionId.substring(0, 10) + "...",
      found: !!session,
      isVerified: session?.isVerified,
    });

    if (!session) {
      return NextResponse.json({
        isVerified: false,
        message: "Session not found",
      });
    }

    // Check expiration (10 minutes)
    if (Date.now() - session.timestamp > 10 * 60 * 1000) {
      qrSessions.delete(sessionId);
      return NextResponse.json({ isVerified: false });
    }

    return NextResponse.json({
      isVerified: session.isVerified,
      userEmail: session.userEmail,
      session: session.session,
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

    console.log("[QR Status POST] Storing:", {
      sessionId: sessionId.substring(0, 10) + "...",
      userEmail: body.userEmail,
      hasSession: !!body.session,
    });

    qrSessions.set(sessionId, {
      isVerified: true,
      userEmail: body.userEmail,
      session: body.session,
      timestamp: Date.now(),
    });

    console.log("[QR Status POST] Stored successfully");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[QR Status POST] Error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
