"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  History,
  Loader2,
  ChevronDown,
  ChevronUp,
  Search,
  Download,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { SkeletonBox, SkeletonAvatar } from "@/components/ui/skeleton-loader";

function SearchLogsPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="glass-card p-6 rounded-xl">
        <div className="flex items-center gap-3 mb-2">
          <SkeletonBox width={32} height={32} rounded="md" />
          <SkeletonBox width={250} height={32} rounded="md" />
        </div>
        <SkeletonBox width={200} height={16} rounded="sm" className="mt-2" />
      </div>

      {/* Controls skeleton */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <SkeletonBox width={300} height={40} rounded="md" />
        <div className="flex gap-3">
          <SkeletonBox width={100} height={36} rounded="md" />
          <SkeletonBox width={100} height={36} rounded="md" />
        </div>
      </div>

      {/* User list skeleton */}
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="glass-card p-5 rounded-xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <SkeletonAvatar size={48} />
                <div className="space-y-2">
                  <SkeletonBox width={180} height={18} rounded="sm" />
                  <SkeletonBox width={140} height={14} rounded="sm" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <SkeletonBox width={60} height={24} rounded="full" />
                <SkeletonBox width={24} height={24} rounded="sm" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// IST Timezone helper functions
const IST_OFFSET = 5.5 * 60 * 60 * 1000; // 5:30 hours in milliseconds

// Helper function to format dates in IST timezone
const formatInIST = (dateString: string, formatStr: string) => {
  try {
    const date = parseISO(dateString);
    // Convert UTC to IST by adding offset
    const istDate = new Date(date.getTime() + IST_OFFSET);
    return format(istDate, formatStr);
  } catch (e) {
    console.error("Date formatting error:", e);
    return dateString;
  }
};

// Helper function for relative time in IST
const formatDistanceToNowIST = (dateString: string, options?: any) => {
  try {
    const date = parseISO(dateString);
    // Convert UTC to IST
    const istDate = new Date(date.getTime() + IST_OFFSET);
    return formatDistanceToNow(istDate, options);
  } catch (e) {
    console.error("Distance to now formatting error:", e);
    return dateString;
  }
};

interface UserSearchLog {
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

/**
 * Admin page to view search history organized by user
 */
export default function AdminSearchLogsByUserPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserSearchLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ userEmail: string; searchId?: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [clearAllConfirm, setClearAllConfirm] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);

  useEffect(() => {
    // Check access first
    const checkAccess = async () => {
      try {
        // Authorization is decided server-side from the session/identity
        // cookie; a missing localStorage email must not bounce the owner out.
        const email = localStorage.getItem("userEmail") || "";

        const response = await fetch("/api/admin/check-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });

        if (!response.ok) {
          router.push("/dashboard");
          return;
        }

        const data = await response.json();
        if (!data.hasAccess) {
          router.push("/dashboard");
          return;
        }

        fetchUserSearchLogs();
      } catch (error) {
        console.error("Error checking access:", error);
        router.push("/dashboard");
      }
    };

    checkAccess();
  }, [router]);

  const fetchUserSearchLogs = async () => {
    try {
      setLoading(true);
      setError(null);

      const userEmail = localStorage.getItem("userEmail") || "";
      const response = await fetch("/api/admin/search-history-by-user", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
      })

      console.log("[Search Logs] Response status:", response.status);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}`;
        try {
          const errorData = await response.json();
          console.log("[Search Logs] Error data:", errorData);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (e) {
          console.log("[Search Logs] Could not parse error JSON");
        }
        setError(errorMessage);
        console.error("[Search Logs] API Error:", errorMessage);
        setUsers([]);
        return;
      }

      const data = await response.json();
      console.log("[Search Logs] Success! Fetched data:", data);
      
      if (data.userSearchLogs && Array.isArray(data.userSearchLogs)) {
        setUsers(data.userSearchLogs);
      } else {
        console.warn("[Search Logs] Unexpected response structure:", data);
        setUsers([]);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      console.error("[Search Logs] Fetch error:", errorMsg);
      setError(errorMsg);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const emailMatch = user.user_email.toLowerCase().includes(searchQuery.toLowerCase());
    const nameMatch = user.full_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const regNoMatch = user.searches.some(search =>
      search.searched_reg_no.toLowerCase().includes(searchQuery.toLowerCase())
    );
    
    return emailMatch || nameMatch || regNoMatch;
  });

  const exportCSV = () => {
    const rows = [["Email", "Full Name", "Registration No Searched", "Search Date"]];

    filteredUsers.forEach((user) => {
      user.searches.forEach((search, idx) => {
        rows.push([
          idx === 0 ? user.user_email : "",
          idx === 0 ? user.full_name || "N/A" : "",
          search.searched_reg_no,
          formatInIST(search.created_at, 'yyyy-MM-dd HH:mm:ss'),
        ]);
      });
    });

    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `search-logs-by-user-${new Date().toISOString()}.csv`;
    a.click();
  };

  const deleteSearchRecord = (userEmail: string, searchId: string) => {
    setDeleteConfirm({ userEmail, searchId });
  };

  const clearAllLogs = async () => {
    try {
      setIsClearingAll(true);
      const userEmail = localStorage.getItem("userEmail") || "";
      const response = await fetch("/api/admin/search-history-by-user", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        body: JSON.stringify({ delete_all_users: true }),
      });

      if (!response.ok) {
        throw new Error("Failed to clear all logs");
      }

      await fetchUserSearchLogs();
      setClearAllConfirm(false);
    } catch (error) {
      console.error("Error clearing all logs:", error);
      alert("Failed to clear all logs");
    } finally {
      setIsClearingAll(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;

    try {
      setIsDeleting(true);
      
      // Check if deleting all logs or single record
      if (deleteConfirm.searchId) {
        // Delete single search record
        const userEmail = localStorage.getItem("userEmail") || "";
        const response = await fetch("/api/admin/search-history-by-user", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            "x-user-email": userEmail,
          },
          body: JSON.stringify({
            user_email: deleteConfirm.userEmail,
            search_id: deleteConfirm.searchId,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to delete record");
        }
      } else {
        // Delete all logs for user
        const userEmail = localStorage.getItem("userEmail") || "";
        const response = await fetch("/api/admin/search-history-by-user", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            "x-user-email": userEmail,
          },
          body: JSON.stringify({
            user_email: deleteConfirm.userEmail,
            delete_all: true,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to delete all logs");
        }
      }

      // Refresh the list
      await fetchUserSearchLogs();
      setDeleteConfirm(null);
    } catch (error) {
      console.error("Error deleting record:", error);
      alert("Failed to delete record");
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return <SearchLogsPageSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 rounded-xl"
        >
          <div className="flex items-center gap-3 mb-2">
            <History className="w-8 h-8 text-blue-500" />
            <h1 className="text-2xl font-semibold tracking-tight">Search History by User</h1>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 rounded-xl border-l-4 border-red-500 bg-red-500/10"
        >
          <h2 className="text-lg font-bold text-red-400 mb-2">Error Loading Search Logs</h2>
          <p className="text-red-300 mb-4">{error}</p>
          <Button
            onClick={fetchUserSearchLogs}
            className="gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 rounded-xl"
      >
        <div className="flex items-center gap-3 mb-2">
          <History className="w-8 h-8 text-blue-500" />
          <h1 className="text-2xl font-semibold tracking-tight">Search History by User</h1>
        </div>
        <p className="text-muted-foreground">
          View all users and their searched registration numbers
        </p>
      </motion.div>

      {/* Search and Export */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex gap-3 flex-col sm:flex-row"
      >
        <Input
          placeholder="Search by email, name, or reg no..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 bg-foreground/[0.09]"
        />
        <Button
          onClick={fetchUserSearchLogs}
          variant="outline"
          className="gap-2 whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
        <Button
          onClick={exportCSV}
          className="gap-2 bg-green-600 hover:bg-green-700 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
        <Button
          onClick={() => setClearAllConfirm(true)}
          variant="outline"
          className="gap-2 border-red-500/50 text-red-400 hover:bg-red-500/10 whitespace-nowrap"
        >
          <Trash2 className="w-4 h-4" />
          Clear All Logs
        </Button>
      </motion.div>

      {/* Clear All Confirm Dialog */}
      <AnimatePresence>
        {clearAllConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="glass-card p-6 rounded-xl max-w-md w-full border border-red-500/30"
            >
              <div className="flex items-center gap-3 mb-3">
                <Trash2 className="w-6 h-6 text-red-400" />
                <h2 className="text-xl font-bold text-foreground">Clear All Logs</h2>
              </div>
              <p className="text-foreground/80 mb-2">
                This will permanently delete <span className="font-bold text-red-400">all search logs</span> for every user.
              </p>
              <p className="text-muted-foreground/70 text-sm mb-6">This action cannot be undone.</p>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setClearAllConfirm(false)}
                  disabled={isClearingAll}
                  className="border-border"
                >
                  Cancel
                </Button>
                <Button
                  onClick={clearAllLogs}
                  disabled={isClearingAll}
                  className="bg-red-600 hover:bg-red-700 gap-2"
                >
                  {isClearingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  {isClearingAll ? "Clearing..." : "Yes, Clear All"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Users List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="space-y-3"
      >
        {filteredUsers.length > 0 ? (
          filteredUsers.map((user, idx) => (
            <motion.div
              key={user.user_email}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="glass-card rounded-xl overflow-hidden"
            >
              {/* User Header */}
              <button
                onClick={() =>
                  setExpandedUser(
                    expandedUser === user.user_email ? null : user.user_email
                  )
                }
                className="w-full p-6 flex items-center justify-between hover:bg-foreground/[0.05] transition-colors"
              >
                <div className="flex-1 text-left">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">
                      {user.user_email.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">
                        {user.full_name || "Unknown User"}
                      </h3>
                      <p className="text-sm text-muted-foreground">{user.user_email}</p>
                    </div>
                  </div>
                </div>

                {/* Stats and Toggle */}
                <div className="flex items-center gap-4">
                  <div className="text-right hidden sm:block">
                    <p className="text-xl font-semibold tracking-tight text-blue-400">
                      {user.search_count}
                    </p>
                    <p className="text-xs text-muted-foreground/70">searches</p>
                  </div>
                  {expandedUser === user.user_email ? (
                    <ChevronUp className="w-5 h-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  )}
                </div>
              </button>

              {/* User Details - Expanded */}
              <AnimatePresence>
                {expandedUser === user.user_email && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="border-t border-border/60 bg-foreground/[0.05]"
                  >
                    <div className="p-6 space-y-4">
                      {/* User Info */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-border/60">
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Email</p>
                          <p className="font-mono text-blue-400">
                            {user.user_email}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Full Name</p>
                          <p className="font-semibold">
                            {user.full_name || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">
                            Total Searches
                          </p>
                          <p className="text-xl font-bold text-green-400">
                            {user.search_count}
                          </p>
                        </div>
                        <div className="flex items-end justify-between">
                          <div>
                            <p className="text-sm text-muted-foreground mb-1">
                              Last Searched
                            </p>
                            <p className="text-sm">
                              {formatDistanceToNowIST(user.last_search, {
                                addSuffix: true,
                              })}
                            </p>
                          </div>
                          <Button
                            onClick={() => setDeleteConfirm({ userEmail: user.user_email })}
                            className="gap-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 whitespace-nowrap"
                            title="Delete all logs for this user"
                          >
                            <Trash2 className="w-4 h-4" />
                            Delete All Logs
                          </Button>
                        </div>
                      </div>

                      {/* Searched Reg Nos */}
                      <div>
                        <h4 className="font-semibold mb-3 text-gray-200">
                          Registration Numbers Searched
                        </h4>
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {user.searches.map((search) => (
                            <motion.div
                              key={search.id}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="flex items-center justify-between p-3 bg-foreground/[0.05] rounded border border-border/60 hover:border-blue-500/30 transition-colors group"
                            >
                              <div>
                                <Badge className="bg-blue-600/30 text-blue-300 font-mono mb-1">
                                  {search.searched_reg_no}
                                </Badge>
                                {search.searched_name && (
                                  <p className="text-xs text-muted-foreground mt-1">
                                    {search.searched_name}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-3">
                                <p className="text-xs text-muted-foreground/70">
                                  {formatInIST(
                                    search.created_at,
                                    "MMM dd, HH:mm"
                                  )}
                                </p>
                                <button
                                  onClick={() => deleteSearchRecord(user.user_email, search.id)}
                                  className="p-2 hover:bg-red-500/20 rounded opacity-0 group-hover:opacity-100 transition-all text-red-400 hover:text-red-300"
                                  title="Delete this search record"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))
        ) : (
          <div className="glass-card p-8 rounded-xl text-center text-muted-foreground">
            <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No users found</p>
          </div>
        )}
      </motion.div>

      {/* Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="glass-card p-4 rounded-xl border-l-4 border-blue-500"
      >
        <p className="text-sm text-muted-foreground">
          💡 <strong>Info:</strong> Showing {filteredUsers.length} user(s) with{" "}
          {filteredUsers.reduce((sum, u) => sum + u.search_count, 0)} total searches.
          Click on a user to see all their searched registration numbers.
        </p>
      </motion.div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50"
            onClick={() => !isDeleting && setDeleteConfirm(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-2xl border border-purple-500/30 p-8 max-w-md w-full mx-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-500/20 mb-4">
                <Trash2 className="w-6 h-6 text-red-500" />
              </div>
              
              <h3 className="text-xl font-bold text-foreground mb-2">
                {deleteConfirm.searchId ? "Delete Search Record" : "Delete All Logs"}
              </h3>
              <p className="text-muted-foreground mb-6">
                {deleteConfirm.searchId 
                  ? "Are you sure you want to delete this search record? This action cannot be undone."
                  : `Are you sure you want to delete ALL search logs for this user? This will permanently remove all ${users.find(u => u.user_email === deleteConfirm.userEmail)?.search_count || 0} search records. This action cannot be undone.`
                }
              </p>

              <div className="flex gap-3">
                <Button
                  onClick={() => setDeleteConfirm(null)}
                  disabled={isDeleting}
                  variant="outline"
                  className="flex-1 border-border text-foreground/80 hover:bg-muted"
                >
                  Cancel
                </Button>
                <Button
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Deleting...
                    </>
                  ) : (
                    <>Delete</>
                  )}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
