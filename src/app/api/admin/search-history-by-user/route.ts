import { NextRequest, NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Admin API endpoint to fetch search history grouped by user with details
 * GET: Fetch all users and their search logs
 * DELETE: Delete a specific search record
 * Requires admin role
 */
export async function GET(request: NextRequest) {
  try {
    console.log("[Admin Search Logs] GET request started");
    
    // Get email from request header
    const userEmail = request.headers.get("x-user-email") || "";
    
    if (!userEmail) {
      console.error("[Admin Search Logs] No user email provided");
      return NextResponse.json(
        { error: "Unauthorized: Not logged in" },
        { status: 401 }
      );
    }

    console.log("[Admin Search Logs] User email:", userEmail);

    // Use admin client to check role
    const insforge = createInsForgeServiceClient();
    const { data: userData, error: roleError } = await insforge.database
      .from("users")
      .select("role")
      .eq("email", userEmail)
      .maybeSingle();
    
    const userRole = userData?.role || null;
    console.log("[Admin Search Logs] User role:", userRole);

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
      try {
        // Fetch user details in smaller batches to avoid gateway timeout
        const batchSize = 50;
        for (let i = 0; i < uniqueEmails.length; i += batchSize) {
          const batch = uniqueEmails.slice(i, i + batchSize);
          const { data, error: usersError } = await insforge.database
            .from("users")
            .select("email, full_name")
            .in("email", batch);

          if (usersError) {
            console.error(`[Admin Search Logs By User] Error fetching users batch ${i / batchSize}:`, usersError);
            // Continue with next batch
          } else {
            usersData = usersData.concat(data || []);
          }
        }
      } catch (error) {
        console.error("[Admin Search Logs By User] Error in user fetch loop:", error);
        // Continue without user details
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
    // Get email from request header
    const userEmail = request.headers.get("x-user-email") || "";
    
    if (!userEmail) {
      return NextResponse.json(
        { error: "Unauthorized: Not logged in" },
        { status: 401 }
      );
    }

    // Use admin client to check role
    const insforge = createInsForgeServiceClient();
    const { data: userData } = await insforge.database
      .from("users")
      .select("role")
      .eq("email", userEmail)
      .maybeSingle();
    
    const userRole = userData?.role || null;

    // Check for admin/owner role
    if (userRole !== "admin" && userRole !== "owner") {
      return NextResponse.json(
        { error: "Forbidden: Admin/Owner role required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { user_email, search_id, delete_all, delete_all_users } = body;

    // Handle delete ALL logs for ALL users (nuclear option)
    if (delete_all_users) {
      const { error } = await insforge.database
        .from("search_history")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000"); // delete all rows

      if (error) {
        console.error("[Admin Delete All Logs] Error:", error);
        return NextResponse.json(
          { error: "Failed to clear all logs" },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { success: true, message: "All search logs cleared successfully" },
        { status: 200 }
      );
    }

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
