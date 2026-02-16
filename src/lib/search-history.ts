/**
 * Search History Utility Functions
 * Provides functions to log and manage search history
 */

import type { SearchHistoryRecord } from "@/types/search-history";

/**
 * Log a search query to the database
 * @param searchedRegNo - Registration number that was searched
 * @param searchedName - Optional: Name of the student being searched
 */
export async function logSearchHistory(
  searchedRegNo: string,
  searchedName?: string
) {
  try {
    const userEmail = localStorage.getItem("userEmail");
    
    if (!userEmail) {
      console.warn("❌ [Search History] User email not found in localStorage");
      console.warn("Available localStorage keys:", Object.keys(localStorage));
      return false;
    }
    
    console.log(`📝 [Search History] Logging search for ${searchedRegNo} by ${userEmail}`);

    const response = await fetch("/api/student/search-history", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-user-email": userEmail,
      },
      body: JSON.stringify({
        searched_reg_no: searchedRegNo,
        searched_name: searchedName,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error("❌ [Search History] Failed to log search history:", errorData);
      return false;
    }

    console.log("✅ [Search History] Search logged successfully!");
  } catch (error) {
    console.error("Error logging search history:", error);
    return false;
  }
}

/**
 * Fetch search history for the current user (auto-cleans up records older than 3 days)
 * @returns Array of search history records
 */
export async function getSearchHistory() {
  try {
    const userEmail = localStorage.getItem("userEmail");
    
    if (!userEmail) {
      console.warn("User email not found in localStorage");
      return [];
    }

    const response = await fetch("/api/student/search-history", {
      method: "GET",
      headers: {
        "x-user-email": userEmail,
      },
    });

    if (!response.ok) {
      console.error("Failed to fetch search history:", await response.json());
      return [];
    }

    const data = await response.json();
    return data.searchHistory || [];
  } catch (error) {
    console.error("Error fetching search history:", error);
    return [];
  }
}

/**
 * Clear all search history for the current user
 */
export async function clearSearchHistory() {
  try {
    const userEmail = localStorage.getItem("userEmail");
    
    if (!userEmail) {
      console.warn("User email not found in localStorage");
      return false;
    }

    const response = await fetch("/api/student/search-history", {
      method: "DELETE",
      headers: {
        "x-user-email": userEmail,
      },
    });

    if (!response.ok) {
      console.error("Failed to clear search history:", await response.json());
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error clearing search history:", error);
    return false;
  }
}

/**
 * Get unique registration numbers from search history
 * @returns Array of unique reg numbers
 */
export async function getUniqueSearchedRegNos() {
  const history = await getSearchHistory();
  const uniqueRegNos = [...new Set(history.map((h: SearchHistoryRecord) => h.searched_reg_no))];
  return uniqueRegNos;
}

/**
 * Get search statistics
 * @returns Object with search statistics
 */
export async function getSearchStats() {
  const history = await getSearchHistory();
  
  return {
    totalSearches: history.length,
    uniqueSearches: new Set(history.map((h: SearchHistoryRecord) => h.searched_reg_no)).size,
    lastSearchedAt: history.length > 0 ? history[0].created_at : null,
    mostSearched: getMostSearched(history),
  };
}

/**
 * Helper function to find most searched registration number
 */
function getMostSearched(history: SearchHistoryRecord[]) {
  if (history.length === 0) return null;
  
  const counts: Record<string, number> = {};
  
  history.forEach((record: SearchHistoryRecord) => {
    counts[record.searched_reg_no] = (counts[record.searched_reg_no] || 0) + 1;
  });
  
  return Object.entries(counts).reduce((max, [regNo, count]) =>
    count > (counts[max[0]] || 0) ? [regNo, count] : max
  )[0] || null;
}
