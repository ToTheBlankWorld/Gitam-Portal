/**
 * TypeScript types for Search History feature
 */

export interface SearchHistoryRecord {
  id: string;
  user_email: string;
  searched_reg_no: string;
  searched_name?: string | null;
  created_at: string;
}

export interface SearchStats {
  totalSearches: number;
  uniqueSearches: number;
  lastSearchedAt: string | null;
  mostSearched: string | null;
}

export interface LogSearchParams {
  searched_reg_no: string;
  searched_name?: string;
}

export interface SearchHistoryResponse {
  success: boolean;
  searchHistory?: SearchHistoryRecord[];
  count?: number;
  message?: string;
  error?: string;
}

export interface SearchHistoryLogResponse {
  success: boolean;
  message?: string;
  error?: string;
}

export interface UseSearchHistoryReturn {
  history: SearchHistoryRecord[];
  stats: SearchStats | null;
  loading: boolean;
  logSearch: (searchedRegNo: string, searchedName?: string) => Promise<boolean>;
  fetchHistory: () => Promise<void>;
  clear: () => Promise<boolean>;
}
