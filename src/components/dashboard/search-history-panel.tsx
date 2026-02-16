"use client";

import { useSearchHistory } from "@/hooks/use-search-history";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, RotateCcw, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";

/**
 * Component to display user's search history
 */
export function SearchHistoryPanel() {
  const { history, stats, loading, clear } = useSearchHistory();

  if (loading) {
    return (
      <Card className="p-6 glass-card">
        <div className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4 animate-spin" />
          <p>Loading search history...</p>
        </div>
      </Card>
    );
  }

  if (history.length === 0) {
    return (
      <Card className="p-6 glass-card">
        <p className="text-gray-400">No search history yet</p>
      </Card>
    );
  }

  return (
    <Card className="p-6 glass-card space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-blue-500" />
          <h3 className="font-semibold text-lg">Search History (Last 3 Days)</h3>
        </div>
        <Button
          onClick={clear}
          variant="outline"
          size="sm"
          className="text-red-500 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Clear
        </Button>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="bg-white/5 rounded-lg p-3">
            <p className="text-xs text-gray-400">Total Searches</p>
            <p className="text-xl font-bold">{stats.totalSearches}</p>
          </div>
          <div className="bg-white/5 rounded-lg p-3">
            <p className="text-xs text-gray-400">Unique Results</p>
            <p className="text-xl font-bold">{stats.uniqueSearches}</p>
          </div>
          {stats.mostSearched && (
            <div className="bg-white/5 rounded-lg p-3">
              <p className="text-xs text-gray-400">Most Searched</p>
              <p className="text-lg font-bold truncate">{stats.mostSearched}</p>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {history.map((record, index) => (
          <motion.div
            key={record.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-center justify-between p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <div>
              <p className="font-medium text-white">{record.searched_reg_no}</p>
              {record.searched_name && (
                <p className="text-sm text-gray-400">{record.searched_name}</p>
              )}
            </div>
            <p className="text-xs text-gray-500">
              {formatDistanceToNow(new Date(record.created_at), {
                addSuffix: true,
              })}
            </p>
          </motion.div>
        ))}
      </div>

      <p className="text-xs text-gray-500 mt-4">
        Search history automatically resets after 3 days to prevent data overflow.
      </p>
    </Card>
  );
}
