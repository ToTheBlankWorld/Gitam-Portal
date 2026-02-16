import { useState, useCallback, useEffect } from "react";
import {
  logSearchHistory,
  getSearchHistory,
  clearSearchHistory,
  getSearchStats,
} from "@/lib/search-history";

interface SearchHistoryRecord {
  id: string;
  user_email: string;
  searched_reg_no: string;
  searched_name?: string;
  created_at: string;
}

interface SearchStats {
  totalSearches: number;
  uniqueSearches: number;
  lastSearchedAt: string | null;
  mostSearched: string | null;
}

/**
 * Hook to manage search history
 * Provides functions to log, fetch, and clear search history
 */
export function useSearchHistory() {
  const [history, setHistory] = useState<SearchHistoryRecord[]>([]);
  const [stats, setStats] = useState<SearchStats | null>(null);
  const [loading, setLoading] = useState(false);

  // Log a search
  const logSearch = useCallback(
    async (searchedRegNo: string, searchedName?: string) => {
      const success = await logSearchHistory(searchedRegNo, searchedName);
      
      if (success) {
        // Refresh history after logging
        await fetchHistory();
      }
      
      return success;
    },
    []
  );

  // Fetch search history
  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getSearchHistory();
      setHistory(data);
      
      // Also update stats
      const searchStats = await getSearchStats();
      setStats(searchStats);
    } catch (error) {
      console.error("Error fetching search history:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Clear search history
  const clear = useCallback(async () => {
    const success = await clearSearchHistory();
    
    if (success) {
      setHistory([]);
      setStats(null);
    }
    
    return success;
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return {
    history,
    stats,
    loading,
    logSearch,
    fetchHistory,
    clear,
  };
}
