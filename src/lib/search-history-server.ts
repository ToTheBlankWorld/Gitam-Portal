/**
 * Server-side search history logging
 * Used to log searches from the backend when profile is accessed
 */

import { createClient } from "@/lib/supabase/server";

/**
 * Log a search on the server side
 * Uses upsert: If user+regNo exists, update timestamp; Otherwise create new
 * Result: No duplicates, only one record per (user, regNo) pair
 * @param userEmail - Email of the user who is viewing the profile
 * @param searchedRegNo - Registration number being viewed
 * @param searchedName - Name of the student being viewed
 */
export async function logSearchHistoryServer(
  userEmail: string,
  searchedRegNo: string,
  searchedName?: string
) {
  try {
    if (!userEmail || !searchedRegNo) {
      console.warn("[Search History Server] Missing required fields");
      return false;
    }

    const supabase = await createClient();

    // Upsert: Insert if new, update timestamp if already exists
    // This prevents duplicates while keeping the latest search time
    const { error } = await supabase.from("search_history").upsert(
      {
        user_email: userEmail,
        searched_reg_no: searchedRegNo.toUpperCase(),
        searched_name: searchedName || null,
        created_at: new Date().toISOString(),
      },
      {
        onConflict: "user_email,searched_reg_no", // Match on these columns
      }
    );

    if (error) {
      console.error("[Search History Server] Error upserting:", error);
      return false;
    }

    console.log(
      `✅ [Search History] Logged/Updated: ${searchedRegNo} by ${userEmail}`
    );
    return true;
  } catch (error) {
    console.error("[Search History Server] Error:", error);
    return false;
  }
}

/**
 * Get all search history (admin only)
 */
export async function getAllSearchHistory(limit = 100) {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("search_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("[Search History Server] Error fetching all:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("[Search History Server] Error:", error);
    return [];
  }
}

/**
 * Get search history for a specific user
 */
export async function getUserSearchHistory(userEmail: string, limit = 50) {
  try {
    if (!userEmail) {
      console.warn("[Search History Server] Email not provided");
      return [];
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("search_history")
      .select("*")
      .eq("user_email", userEmail)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("[Search History Server] Error fetching user history:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("[Search History Server] Error:", error);
    return [];
  }
}

/**
 * Get statistics for search history
 */
export async function getSearchHistoryStats() {
  try {
    const supabase = await createClient();

    // Get total searches
    const { count: totalSearches } = await supabase
      .from("search_history")
      .select("*", { count: "exact", head: true });

    // Get unique users
    const { data: allRecords } = await supabase
      .from("search_history")
      .select("user_email");

    const uniqueUsers = new Set(allRecords?.map((r) => r.user_email) || []);

    // Get last search
    const { data: lastSearch } = await supabase
      .from("search_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1);

    return {
      totalSearches: totalSearches || 0,
      uniqueUsers: uniqueUsers.size,
      lastSearchedAt: lastSearch?.[0]?.created_at || null,
    };
  } catch (error) {
    console.error("[Search History Server] Error fetching stats:", error);
    return {
      totalSearches: 0,
      uniqueUsers: 0,
      lastSearchedAt: null,
    };
  }
}
