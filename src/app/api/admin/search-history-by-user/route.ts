import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { createInsForgeServerClient } from "@/lib/insforge/server";
import { cookies } from "next/headers";

/**
 * Admin API endpoint to fetch search history grouped by user with details
 * GET: Fetch all users and their search logs
 * DELETE: Delete a specific search record
 * Requires admin role
 */
export async function GET(request: NextRequest) {
  try {
    console.log("[Admin Search Logs] GET request started");
    
    // Try InsForge session first
    const insforge = createInsForgeServerClient();
    const { data: { session: insforgSession } } = await insforge.auth.getCurrentSession();
    console.log("[Admin Search Logs] InsForge session:", insforgSession ? insforgSession.user.email : "not found");
    
    let userEmail = insforgSession?.user?.email;
    let userRole: string | null | undefined = null;

    // If no InsForge session, try our custom session
    if (!userEmail) {
      console.log("[Admin Search Logs] No InsForge session, trying custom session");
      const session = await getSession();
      
      if (session) {
        userEmail = session.email;
        userRole = session.role;
        console.log("[Admin Search Logs] Custom session found - email:", userEmail, "role:", userRole);
      }
    }

    // If still no email, try to get from cookies directly
    if (!userEmail) {
      const cookieStore = await cookies();
      const emailCookie = cookieStore.get("chitti_email");
      userEmail = emailCookie?.value;
      console.log("[Admin Search Logs] Cookie fallback - email:", userEmail);
    }

    if (!userEmail) {
      console.error("[Admin Search Logs] No user email found in any auth method");
      return NextResponse.json(
        { error: "Unauthorized: Not logged in" },
        { status: 401 }
      );
    }

    // If we don't have role yet, check database
    if (!userRole) {
      console.log("[Admin Search Logs] Checking database for role of", userEmail);
      const { data: userData } = await insforge.database
        .from("users")
        .select("role")
        .eq("email", userEmail)
        .single();
      
      userRole = userData?.role || null;
      console.log("[Admin Search Logs] Database role:", userRole);
    }

    // Check for admin/owner role
    if (userRole !== "admin" && userRole !== "owner") {
      console.error(`[Admin Search Logs] Insufficient permissions: ${userRole}`);
      return NextResponse.json(
        { error: `Forbidden: Admin/Owner role required. Current role: ${userRole || "none"}` },
        { status: 403 }
      );
    }

    console.log("[Admin Search Logs] User authorized (" + userEmail + "), fetching data...");

    // Get all search history with id field
    interface SearchHistoryRow {
      id: string;
      user_email: string;
      searched_reg_no: string;
      searched_name?: string | null;
      created_at: string;
    }

    const { data: allSearches, error: searchError } = await insforge.database
      .from("search_history")
      .select(
        "id, user_email, searched_reg_no, searched_name, created_at"
      )
      .order("created_at", { ascending: false }) as any as {
      data: SearchHistoryRow[] | null;
      error: any;
    };

    if (searchError) {
      console.error("[Admin Search Logs By User] Error fetching searches:", searchError);
      return NextResponse.json(
        { error: "Failed to fetch search data", details: searchError.message },
        { status: 500 }
      );
    }

    // Get all emails for user lookup
    const uniqueEmails = [...new Set(allSearches?.map((s) => s.user_email) || [])];

    // Get user details from users table (only if there are emails)
    let usersData: Array<{ email: string; full_name?: string }> = [];
    if (uniqueEmails.length > 0) {
      const { data, error: usersError } = await insforge.database
        .from("users")
        .select("email, full_name")
        .in("email", uniqueEmails);

      if (usersError) {
        console.error("[Admin Search Logs By User] Error fetching users:", usersError);
        // Continue without user details
      } else {
        usersData = data || [];
      }
    }

    // Create a map of user details
    const userDetailsMap = new Map(
      usersData?.map((u) => [u.email, u.full_name]) || []
    );

    // Group searches by user
    const userSearchMap = new Map<
      string,
      {
        user_email: string;
        full_name?: string;
        search_count: number;
        last_search: string;
        searches: Array<{
          id: string;
          searched_reg_no: string;
          searched_name?: string;
          created_at: string;
        }>;
      }
    >();

    allSearches?.forEach((search) => {
      const userEmail = search.user_email;

      if (!userSearchMap.has(userEmail)) {
        userSearchMap.set(userEmail, {
          user_email: userEmail,
          full_name: userDetailsMap.get(userEmail),
          search_count: 0,
          last_search: search.created_at,
          searches: [],
        });
      }

      const userEntry = userSearchMap.get(userEmail)!;
      userEntry.search_count += 1;
      userEntry.searches.push({
        id: search.id,
        searched_reg_no: search.searched_reg_no,
        searched_name: search.searched_name || undefined,
        created_at: search.created_at,
      });
    });

    // Convert to array and sort by last_search (newest first)
    const userSearchLogs = Array.from(userSearchMap.values()).sort(
      (a, b) =>
        new Date(b.last_search).getTime() - new Date(a.last_search).getTime()
    );

    console.log(
      `[Admin] Fetched ${userSearchLogs.length} users with ${allSearches?.length || 0} total searches`
    );

    return NextResponse.json(
      {
        success: true,
        userSearchLogs,
        totalUsers: userSearchLogs.length,
        totalSearches: allSearches?.length || 0,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Search Logs By User] Error:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}

/**
 * DELETE handler - Delete a specific search record
 */
export async function DELETE(request: NextRequest) {
  try {
    // Try InsForge session first
    const insforge = createInsForgeServerClient();
    const { data: { session: insforgSession } } = await insforge.auth.getCurrentSession();
    let userEmail = insforgSession?.user?.email;
    let userRole: string | null | undefined = null;

    // If no InsForge session, try our custom session
    if (!userEmail) {
      const session = await getSession();
      if (session) {
        userEmail = session.email;
        userRole = session.role;
      }
    }

    // If still no email, try to get from cookies directly
    if (!userEmail) {
      const cookieStore = await cookies();
      const emailCookie = cookieStore.get("chitti_email");
      userEmail = emailCookie?.value;
    }

    if (!userEmail) {
      return NextResponse.json(
        { error: "Unauthorized: Not logged in" },
        { status: 401 }
      );
    }

    // If we don't have role yet, check database
    if (!userRole) {
      const { data: userData } = await insforge.database
        .from("users")
        .select("role")
        .eq("email", userEmail)
        .single();
      
      userRole = userData?.role || null;
    }

    // Check for admin/owner role
    if (userRole !== "admin" && userRole !== "owner") {
      return NextResponse.json(
        { error: "Forbidden: Admin/Owner role required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { user_email, search_id, delete_all } = body;

    if (!user_email) {
      return NextResponse.json(
        { error: "Missing user_email" },
        { status: 400 }
      );
    }

    // Handle delete all logs for user
    if (delete_all) {
      const { error } = await insforge.database
        .from("search_history")
        .delete()
        .eq("user_email", user_email);

      if (error) {
        console.error("[Admin Delete All Searches] Error deleting all records:", error);
        return NextResponse.json(
          { error: "Failed to delete all search records" },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { success: true, message: "All search records deleted successfully" },
        { status: 200 }
      );
    }

    // Handle delete single search record
    if (!search_id) {
      return NextResponse.json(
        { error: "Missing search_id or delete_all flag" },
        { status: 400 }
      );
    }

    // Delete the search record
    const { error } = await insforge.database
      .from("search_history")
      .delete()
      .eq("id", search_id)
      .eq("user_email", user_email);

    if (error) {
      console.error("[Admin Delete Search] Error deleting record:", error);
      return NextResponse.json(
        { error: "Failed to delete search record" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, message: "Search record deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Delete Search] Error:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}
