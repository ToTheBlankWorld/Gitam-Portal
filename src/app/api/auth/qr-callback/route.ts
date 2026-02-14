import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/auth/qr-callback
 * Server-side OAuth callback handler
 * Exchanges the auth code for a session server-to-server
 */
export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const token = url.searchParams.get("token");
    const error = url.searchParams.get("error");
    const error_description = url.searchParams.get("error_description");

    console.log("[QR API Callback] Received OAuth response:", {
      hasCode: !!code,
      hasState: !!state,
      hasToken: !!token,
      error,
    });

    if (error) {
      console.error("[QR API Callback] OAuth error:", error, error_description);
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", error);
      return NextResponse.redirect(redirectUrl);
    }

    if (!code) {
      console.error("[QR API Callback] No authorization code received");
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", "no_code");
      return NextResponse.redirect(redirectUrl);
    }

    if (!token) {
      console.error("[QR API Callback] No QR token provided");
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", "no_token");
      return NextResponse.redirect(redirectUrl);
    }

    console.log("[QR API Callback] Exchanging code for session...");
    const supabase = await createClient();

    // Exchange code for session
    const { data: { user }, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    console.log("[QR API Callback] Code exchange result:", {
      hasUser: !!user,
      userEmail: user?.email,
      exchangeError: exchangeError?.message,
    });

    if (exchangeError || !user) {
      console.error("[QR API Callback] Failed to exchange code:", exchangeError?.message);
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", "code_exchange_failed");
      return NextResponse.redirect(redirectUrl);
    }

    // Get the session
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    console.log("[QR API Callback] Session retrieval:", {
      hasSession: !!session,
      sessionError: sessionError?.message,
    });

    if (!session) {
      console.error("[QR API Callback] No session after exchange:", sessionError?.message);
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", "no_session");
      return NextResponse.redirect(redirectUrl);
    }

    // Validate GITAM email
    const userEmail = session.user.email;
    const isValidGitam =
      userEmail?.endsWith("@gitam.in") ||
      userEmail?.endsWith("@student.gitam.edu");

    console.log("[QR API Callback] Email validation:", {
      email: userEmail,
      isValid: isValidGitam,
    });

    if (!isValidGitam) {
      console.error("[QR API Callback] Invalid GITAM email:", userEmail);
      // Sign out invalid user
      const signoutSupabase = await createClient();
      await signoutSupabase.auth.signOut();
      
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", "invalid_domain");
      return NextResponse.redirect(redirectUrl);
    }

    console.log("[QR API Callback] Valid GITAM user, completing QR auth...");

    // Send session to desktop via complete endpoint
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    const completeResponse = await fetch(
      `${baseUrl}/api/auth/qr/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          session: {
            access_token: session.access_token,
            refresh_token: session.refresh_token,
            user: session.user,
          },
        }),
      }
    );

    if (!completeResponse.ok) {
      const errorText = await completeResponse.text();
      console.error("[QR API Callback] Failed to complete QR auth:", errorText);
      const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
      redirectUrl.searchParams.set("error", "qr_complete_failed");
      return NextResponse.redirect(redirectUrl);
    }

    console.log("[QR API Callback] QR auth completed successfully");

    // Create response to redirect to success page with session cookies
    const redirectUrl = new URL(
      `/auth/qr-login?step=success&token=${token}`,
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    );

    const response = NextResponse.redirect(redirectUrl);

    // Sign out the phone on response (since we're server-side, the session was created)
    // This will be handled client-side via the success page
    
    return response;
  } catch (error) {
    console.error("[QR API Callback] Unexpected error:", error);
    const redirectUrl = new URL("/", process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
    redirectUrl.searchParams.set("error", "callback_error");
    return NextResponse.redirect(redirectUrl);
  }
}
