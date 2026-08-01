"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, History, TrendingUp } from "lucide-react";
import { StudentProfileSearch } from "@/components/dashboard/student-profile-search";
import { SearchHistoryPanel } from "@/components/dashboard/search-history-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * Search Dashboard - Main page for search and history
 * This page demonstrates the search history feature integration
 */
export default function SearchDashboard() {
  const [activeTab, setActiveTab] = useState<"search" | "history">("search");

  return (
    <div className="space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 rounded-xl"
      >
        <div className="flex items-center gap-3 mb-2">
          <Search className="h-8 w-8 text-blue-500" />
          <h1 className="text-2xl font-semibold tracking-tight">Search & History</h1>
        </div>
        <p className="text-muted-foreground">
          Search for student profiles and view your search history. Records are kept for 3 days automatically.
        </p>
      </motion.div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "search" | "history")} className="w-full">
        <TabsList className="grid w-full grid-cols-2 glass-card p-1.5">
          <TabsTrigger value="search" className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            <span>Search</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            <span>History</span>
          </TabsTrigger>
        </TabsList>

        {/* Search Tab */}
        <TabsContent value="search" className="space-y-6">
          <motion.div
            key="search"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <StudentProfileSearch />
          </motion.div>

          {/* Info Box */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-6 rounded-xl border-l-4 border-blue-500"
          >
            <div className="flex gap-4">
              <TrendingUp className="h-6 w-6 text-blue-500 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold mb-2">How it works</h3>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>✓ Enter a registration number and click Search</li>
                  <li>✓ View the student's profile if found</li>
                  <li>✓ Your search is automatically logged to your history</li>
                  <li>✓ Go to History tab to view all your searches</li>
                </ul>
              </div>
            </div>
          </motion.div>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-6">
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <SearchHistoryPanel />
          </motion.div>

          {/* Info Box */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-6 rounded-xl border-l-4 border-green-500"
          >
            <div className="flex gap-4">
              <History className="h-6 w-6 text-green-500 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold mb-2">About Search History</h3>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>🕐 Searches are kept for 3 days from the search date</li>
                  <li>📊 View total searches, unique results, and most searched students</li>
                  <li>🗑️ Click "Clear" button to delete all your search history</li>
                  <li>♻️ Records older than 3 days are automatically deleted</li>
                </ul>
              </div>
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
