import { NextRequest, NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { getUserRole } from "@/lib/roles";

async function checkAdminAccess(email: string): Promise<boolean> {
  try {
    const userRole = await getUserRole(email);
    return userRole === "owner";
  } catch (error) {
    console.error("[RateLimit API] Error checking admin access:", error);
    return false;
  }
}

// GET: Fetch all daily_search_quotas with pagination
export async function GET(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");

    // Check admin access
    if (!userEmail || !(await checkAdminAccess(userEmail))) {
      return NextResponse.json(
        { error: "Unauthorized: Only admins can access this endpoint" },
        { status: 403 }
      );
    }

    // Get page and pageSize from query params
    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const pageSize = Math.min(100, parseInt(searchParams.get("pageSize") || "10"));
    const offset = (page - 1) * pageSize;

    const insforge = createInsForgeServiceClient();

    // Get total count
    const { data: allData, error: countError } = await insforge.database
      .from("daily_search_quotas")
      .select("*");

    if (countError) {
      console.error("[RateLimit API] Error getting count:", countError);
      return NextResponse.json(
        { error: "Failed to fetch quota count" },
        { status: 500 }
      );
    }

    const count = allData?.length || 0;

    // Get paginated data
    const data = allData?.slice(offset, offset + pageSize);
    const error = null;

    if (error) {
      console.error("[RateLimit API] Error fetching quotas:", error);
      return NextResponse.json(
        { error: "Failed to fetch quotas" },
        { status: 500 }
      );
    }

    console.log(
      `[RateLimit API] Fetched ${data?.length || 0} quotas (page ${page}, total: ${count})`
    );

    return NextResponse.json({
      data: data || [],
      total: count || 0,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("[RateLimit API] Unexpected error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST: Reset user's quota or perform other actions
export async function POST(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");

    // Check admin access
    if (!userEmail || !(await checkAdminAccess(userEmail))) {
      return NextResponse.json(
        { error: "Unauthorized: Only admins can access this endpoint" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action, userEmail: targetEmail } = body;

    if (!action || !targetEmail) {
      return NextResponse.json(
        { error: "Missing required fields: action and userEmail" },
        { status: 400 }
      );
    }

    const insforge = createInsForgeServiceClient();

    if (action === "reset") {
      // Reset the searches_today to 0
      const { error } = await insforge.database
        .from("daily_search_quotas")
        .update({
          searches_today: 0,
          updated_at: new Date().toISOString(),
        })
        .eq("user_email", targetEmail);

      if (error) {
        console.error("[RateLimit API] Error resetting quota:", error);
        return NextResponse.json(
          { error: "Failed to reset quota" },
          { status: 500 }
        );
      }

      console.log(`[RateLimit API] Reset quota for ${targetEmail} by ${userEmail}`);

      return NextResponse.json({
        success: true,
        message: `Quota reset for ${targetEmail}`,
      });
    } else {
      return NextResponse.json(
        { error: `Unknown action: ${action}` },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("[RateLimit API] Unexpected error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
