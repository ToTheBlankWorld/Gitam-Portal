"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Shield, Ban, UserCheck, Loader2, Edit2, Copy, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { SkeletonBox, SkeletonAvatar } from "@/components/ui/skeleton-loader";

function UserManagementSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <SkeletonBox width={24} height={24} rounded="md" />
          <SkeletonBox width={180} height={28} rounded="md" />
        </div>
        <SkeletonBox width={220} height={16} rounded="sm" />
      </div>

      {/* Search skeleton */}
      <div className="glass-card p-4">
        <SkeletonBox width="100%" height={40} rounded="md" />
      </div>

      {/* User list skeleton */}
      <div className="glass-card p-4 space-y-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
            <div className="flex items-center gap-4">
              <SkeletonAvatar size={40} />
              <div className="space-y-2">
                <SkeletonBox width={200} height={16} rounded="sm" />
                <SkeletonBox width={120} height={14} rounded="sm" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <SkeletonBox width={60} height={24} rounded="full" />
              <SkeletonBox width={32} height={32} rounded="md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface User {
  id: string;
  email: string;
  full_name?: string;
  role: "user" | "admin" | "owner";
  is_banned?: boolean;
  login_count: number;
  first_login?: string;
  last_login?: string;
  created_at: string;
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [searchEmail, setSearchEmail] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const email = localStorage.getItem("userEmail") || "";
      
      const response = await fetch("/api/admin/users", {
        headers: {
          "x-user-email": email,
        },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch users");
      }

      setUsers(data.users || []);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch users",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateUser = async (email: string, updates: { role?: "user" | "admin" | "owner"; is_banned?: boolean }) => {
    try {
      setUpdating(email);
      const userEmail = localStorage.getItem("userEmail") || "";
      
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        body: JSON.stringify({ email, ...updates }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      // Update local state
      setUsers(users.map(u => u.email === email ? { ...u, ...updates } : u as User));
      toast({
        title: "Success",
        description: `User ${email} updated successfully`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update user",
        variant: "destructive",
      });
    } finally {
      setUpdating(null);
    }
  };

  const filteredUsers = users.filter(u => u.email.toLowerCase().includes(searchEmail.toLowerCase()));
  
  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchEmail]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

  if (loading) {
    return <UserManagementSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6"
      >
        <div className="flex items-center gap-3 mb-4">
          <Shield className="w-6 h-6 text-blue-500" />
          <h1 className="text-2xl font-bold">User Management</h1>
        </div>
        <p className="text-gray-400">Manage user roles and permissions</p>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-card p-4"
      >
        <input
          type="text"
          placeholder="Search by email..."
          value={searchEmail}
          onChange={(e) => setSearchEmail(e.target.value)}
          className="w-full px-4 py-2 bg-white/10 dark:bg-white/10 light:bg-gray-200 border border-white/20 dark:border-white/20 light:border-gray-300 rounded-lg text-white dark:text-white light:text-gray-900 placeholder-gray-500 dark:placeholder-gray-500 light:placeholder-gray-400 focus:outline-none focus:border-blue-500"
        />
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="grid grid-cols-1 md:grid-cols-4 gap-4"
      >
        {[
          { label: "Total Users", value: users.length, color: "text-blue-400" },
          { label: "Admins", value: users.filter(u => u.role === "admin").length, color: "text-blue-400" },
          { label: "Owners", value: users.filter(u => u.role === "owner").length, color: "text-purple-400" },
          { label: "Banned", value: users.filter(u => u.is_banned).length, color: "text-red-400" },
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + index * 0.05 }}
            className="glass-card p-4"
          >
            <p className="text-gray-400 text-sm mb-2">{stat.label}</p>
            <p className={cn("text-2xl font-bold", stat.color)}>{stat.value}</p>
          </motion.div>
        ))}
      </motion.div>

      {/* Users Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="glass-card overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Email</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Full Name</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Role</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Status</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Logins</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Joined</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-300 dark:text-gray-300 light:text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.map((user, index) => (
                <motion.tr
                  key={user.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.05 }}
                  className="border-b border-white/5 hover:bg-white/5 transition-colors"
                >
                  {/* Email */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono text-blue-400">{user.email}</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(user.email);
                          toast({ title: "Copied", description: "Email copied to clipboard" });
                        }}
                        className="p-1 hover:bg-white/10 rounded"
                      >
                        <Copy className="w-3 h-3 text-gray-400" />
                      </button>
                    </div>
                  </td>

                  {/* Full Name */}
                  <td className="px-6 py-4">
                    <span className="text-sm text-gray-300 dark:text-gray-300 light:text-gray-700">{user.full_name || "-"}</span>
                  </td>

                  {/* Role */}
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-medium",
                      user.role === "owner" && "bg-purple-500/20 text-purple-400",
                      user.role === "admin" && "bg-blue-500/20 text-blue-400",
                      user.role === "user" && "bg-gray-500/20 text-gray-400"
                    )}>
                      {user.role.toUpperCase()}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-medium",
                      user.is_banned 
                        ? "bg-red-500/20 text-red-400" 
                        : "bg-green-500/20 text-green-400"
                    )}>
                      {user.is_banned ? "BANNED" : "ACTIVE"}
                    </span>
                  </td>

                  {/* Logins */}
                  <td className="px-6 py-4 text-sm text-gray-400">
                    {user.login_count}
                  </td>

                  {/* Joined */}
                  <td className="px-6 py-4 text-sm text-gray-400">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {/* Make Admin */}
                      {user.role !== "admin" && user.role !== "owner" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateUser(user.email, { role: "admin" })}
                          disabled={updating === user.email}
                          className="text-xs"
                        >
                          {updating === user.email ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <UserCheck className="w-3 h-3" />
                          )}
                          Admin
                        </Button>
                      )}

                      {/* Remove Admin */}
                      {user.role === "admin" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateUser(user.email, { role: "user" })}
                          disabled={updating === user.email}
                          className="text-xs"
                        >
                          {updating === user.email ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <UserCheck className="w-3 h-3" />
                          )}
                          Unadmin
                        </Button>
                      )}

                      {/* Ban/Unban */}
                      <Button
                        size="sm"
                        variant={user.is_banned ? "outline" : "destructive"}
                        onClick={() => updateUser(user.email, { is_banned: !user.is_banned })}
                        disabled={updating === user.email}
                        className="text-xs"
                      >
                        {updating === user.email ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Ban className="w-3 h-3" />
                        )}
                        {user.is_banned ? "Unban" : "Ban"}
                      </Button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {paginatedUsers.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <Shield className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No users found</p>
          </div>
        )}

        {/* Pagination Controls */}
        {filteredUsers.length > 0 && (
          <div className="flex items-center justify-between p-4 border-t border-white/10">
            <div className="text-sm text-gray-400">
              Showing {startIndex + 1}-{Math.min(endIndex, filteredUsers.length)} of {filteredUsers.length}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="text-xs"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </Button>
              <div className="px-3 py-1 bg-white/10 rounded text-sm text-gray-300">
                Page {currentPage} of {totalPages}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="text-xs"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
