import { NextRequest, NextResponse } from "next/server";

/**
 * Verifies QR authorization from mobile device
 * Called after user grants permission on mobile and selects Google account
 */
export async function POST(request: NextRequest) {
  try {
    console.log("[QR Verify] POST request received");
    
    const body = await request.json();
    const { sessionId, session } = body;

    console.log("[QR Verify] Received verification request:", {
      sessionId: sessionId?.substring(0, 10) + "...",
      hasSession: !!session,
      hasAccessToken: !!session?.access_token,
      userEmail: session?.user?.email,
    });

    if (!sessionId || !session) {
      console.error("[QR Verify] Missing sessionId or session data");
      return NextResponse.json(
        { error: "Missing sessionId or session data" },
        { status: 400 }
      );
    }

    const { access_token, refresh_token, user } = session;

    // Verify the session has valid user data
    if (!user?.email) {
      console.error("[QR Verify] Invalid session - no user email");
      return NextResponse.json(
        { error: "Invalid session - no user email" },
        { status: 401 }
      );
    }

    const userEmail = user.email;
    console.log("[QR Verify] User email:", userEmail);

    // Validate GITAM email domain FIRST
    const isValidDomain = userEmail.endsWith("@gitam.in") || 
                          userEmail.endsWith("@student.gitam.edu");
    
    if (!isValidDomain) {
      console.error("[QR Verify] Invalid domain:", userEmail);
      return NextResponse.json(
        { error: "Only GITAM email addresses (@gitam.in or @student.gitam.edu) are allowed" },
        { status: 403 }
      );
    }

    console.log("[QR Verify] Domain validation passed, storing session...");

    // Store the verification result with full session
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/qr/status/${sessionId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isVerified: true,
          userEmail,
          session: {
            access_token,
            refresh_token,
            user,
          },
          timestamp: Date.now(),
        }),
      });

      console.log("[QR Verify] Store response:", response.status);
      if (!response.ok) {
        console.error("[QR Verify] Failed to store session:", response.status);
        return NextResponse.json({ error: "Failed to store session" }, { status: 500 });
      }

      console.log("[QR Verify] Session stored successfully!");
      return NextResponse.json({
        success: true,
        message: "QR verification successful",
        userEmail,
      });
    } catch (error) {
      console.error("[QR Verify] Store error:", error);
      return NextResponse.json(
        { error: "Failed to store session" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[QR Verify] Error:", error);
    
    // Check if it's a parsing error
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Verification failed" },
      { status: 500 }
    );
  }
}
