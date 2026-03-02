/**
 * Server-side search history logging
 * Used to log searches from the backend when profile is accessed
 */

import { createInsForgeServerClient } from "@/lib/insforge/server";
import { incrementSearchCount, checkDailySearchLimit } from "@/lib/rate-limit";

// Deduplication cache: Track recent searches to prevent double-incrementing
// Key: "email:regdno", Value: timestamp of last increment
const recentIncrements = new Map<string, number>();
const DEDUP_WINDOW = 3000; // 3 seconds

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
      return false;
    }

    // CHECK RATE LIMIT BEFORE LOGGING
    const limitCheck = await checkDailySearchLimit(userEmail);
    
    if (!limitCheck.allowed) {
      return false;
    }

    const insforge = createInsForgeServerClient();

    // Upsert: Insert if new, update timestamp if already exists
    // This prevents duplicates while keeping the latest search time
    const { error } = await insforge.database.from("search_history").insert(
      {
        user_email: userEmail,
        searched_reg_no: searchedRegNo.toUpperCase(),
        searched_name: searchedName || null,
        created_at: new Date().toISOString(),
      }
    );

    if (error) {
      // '23505' = unique constraint violation = record already exists for this user+regNo
      // This is NOT a rate limit issue - the search was already logged previously
      if (error.code === "23505") {
        console.log(`[Search History Server] Duplicate entry for ${userEmail}:${searchedRegNo}, already logged`);
        // Fall through to increment quota (new view of same profile counts)
      } else {
        console.error("[Search History Server] Error upserting:", error);
        return false;
      }
    }

    // Increment the daily search quota counter (with deduplication)
    const dedupKey = `${userEmail}:${searchedRegNo}`;
    const lastIncrementTime = recentIncrements.get(dedupKey) || 0;
    const now = Date.now();
    
    if (now - lastIncrementTime > DEDUP_WINDOW) {
      try {
        recentIncrements.set(dedupKey, now);
        await incrementSearchCount(userEmail);
      } catch (quotaError) {
        console.error(`[Rate Limit] Error incrementing quota for ${userEmail}:`, quotaError);
        // Don't fail the search if quota increment fails - logging is primary function
      }
    }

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
    const insforge = createInsForgeServerClient();

    const { data, error } = await insforge.database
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
      return [];
    }

    const insforge = createInsForgeServerClient();

    const { data, error } = await insforge.database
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
    const insforge = createInsForgeServerClient();

    // Get total searches
    const { count: totalSearches } = await insforge.database
      .from("search_history")
      .select("*", { count: "exact", head: true });

    // Get unique users
    const { data: allRecords } = await insforge.database
      .from("search_history")
      .select("user_email");

    const uniqueUsers = new Set(allRecords?.map((r) => r.user_email) || []);

    // Get last search
    const { data: lastSearch } = await insforge.database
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
