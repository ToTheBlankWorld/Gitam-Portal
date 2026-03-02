import { NextRequest, NextResponse } from "next/server";
import { createInsForgeClient } from "@/lib/insforge/client";
import { getUserRole } from "@/lib/roles";
import { resetUserQuota } from "@/lib/rate-limit";

/**
 * GET /api/admin/search-quotas - Get all user search quotas
 * Requires: admin or owner role
 */
export async function GET(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");

    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 400 }
      );
    }

    // Check if user is admin/owner
    const role = await getUserRole(userEmail);
    if (role !== "admin" && role !== "owner") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      );
    }

    const insforge = createInsForgeClient();

    // Get all search quotas
    const { data: quotas, error } = await insforge.database
      .from("daily_search_quotas")
      .select()
      .order("searches_today", { ascending: false });

    if (error) {
      console.error("[Admin Quotas] Error fetching:", error);
      return NextResponse.json(
        { error: "Failed to fetch quotas" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        count: quotas?.length || 0,
        quotas: quotas || [],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Quotas] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/search-quotas - Reset a user's search quota
 * Body: { user_email }
 * Requires: admin or owner role
 */
export async function POST(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");

    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 400 }
      );
    }

    // Check if user is admin/owner
    const role = await getUserRole(userEmail);
    if (role !== "admin" && role !== "owner") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      );
    }

    const { user_email: targetEmail } = await request.json();

    if (!targetEmail) {
      return NextResponse.json(
        { error: "user_email is required" },
        { status: 400 }
      );
    }

    // Reset the quota
    const success = await resetUserQuota(targetEmail);

    if (!success) {
      return NextResponse.json(
        { error: "Failed to reset quota" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Quota reset for ${targetEmail}`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Quotas] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/admin/search-quotas?email=user@example.com - Get specific user's quota
 * Requires: admin or owner role
 */
export async function PATCH(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");
    const email = request.nextUrl.searchParams.get("email");

    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 400 }
      );
    }

    if (!email) {
      return NextResponse.json(
        { error: "Target email not provided" },
        { status: 400 }
      );
    }

    // Check if user is admin/owner
    const role = await getUserRole(userEmail);
    if (role !== "admin" && role !== "owner") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 403 }
      );
    }

    const insforge = createInsForgeClient();

    // Get specific user's quota
    const { data: quota, error } = await insforge.database
      .from("daily_search_quotas")
      .select()
      .eq("user_email", email)
      .maybeSingle();

    if (error) {
      console.error("[Admin Quotas] Error fetching user quota:", error);
      return NextResponse.json(
        { error: "User quota not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        quota,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Quotas] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
