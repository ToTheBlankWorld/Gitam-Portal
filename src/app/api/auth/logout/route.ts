import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { clearCache } from "@/lib/gitam/mobile-api";

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    
    // Clear all session cookies
    cookieStore.delete("chitti_session");
    cookieStore.delete("chitti_user");
    cookieStore.delete("GITAM_SESSION_ID");
    cookieStore.delete("GAPI_AUTH");
    
    // Clear mobile API cache
    console.log("[Logout] Clearing mobile API cache");
    clearCache();
    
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
