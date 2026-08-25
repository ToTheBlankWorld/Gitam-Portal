import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearCache } from "@/lib/gitam/mobile-api";
import { clearGlearnCache } from "@/lib/gitam/glearn";
import { purgeLegacyAuthCookies } from "@/lib/session";

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();

    // Clear all session cookies
    cookieStore.delete("gitamrepo_session");
    cookieStore.delete("gitamrepo_user");
    cookieStore.delete("gitamrepo_email");
    cookieStore.delete("gitamrepo_auth");
    cookieStore.delete("GITAM_SESSION_ID");
    cookieStore.delete("GAPI_AUTH");

    // Sweep out auth cookies from any previous name this app used.
    const purged = await purgeLegacyAuthCookies();
    if (purged.length) console.log(`[Logout] Purged stale cookies: ${purged.join(", ")}`);

    // Clear student data caches
    console.log("[Logout] Clearing student API caches");
    clearCache();
    clearGlearnCache();
    
    // Send response with cache-clear headers
    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully",
      cacheCleared: true
    });

    // Force clear all caches and storage
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    response.headers.set("Clear-Site-Data", '"cache", "cookies", "storage"');
    
    return response;
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json(
      { error: "Failed to logout" },
      { status: 500 }
    );
  }
}
