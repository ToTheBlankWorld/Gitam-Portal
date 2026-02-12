"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bell, ChevronRight, AlertCircle, Info, Loader2, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Notice {
  id: string;
  title: string;
  content: string;
  date: string;
  category?: string;
}

export function NotificationsCard() {
  const [loading, setLoading] = useState(true);
  const [notices, setNotices] = useState<Notice[]>([]);

  useEffect(() => {
    fetchNotices();
  }, []);

  const fetchNotices = async () => {
    try {
      const response = await fetch("/api/student/notices");
      const data = await response.json();
      
      if (data.success && data.notices) {
        setNotices(data.notices.slice(0, 4)); // Show only first 4
      }
    } catch (error) {
      console.error("Error fetching notices:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };

  if (loading) {
    return (
      <div className="glass rounded-xl p-6">
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
        </div>
      </div>
    );
  }

  return (
    <div className="glass rounded-xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="relative p-2 bg-red-500/10 rounded-lg">
            <Bell className="w-5 h-5 text-red-500" />
            {notices.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white dark:text-white light:text-white text-xs font-bold rounded-full flex items-center justify-center">
                {notices.length}
              </span>
            )}
          </div>
          <h3 className="font-semibold text-white dark:text-white light:text-gray-900">Notices</h3>
        </div>
        <Link href="/dashboard/notices">
          <Button variant="ghost" size="sm" className="text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>

      {/* Notices List */}
      <div className="space-y-3">
        {notices.length > 0 ? (
          notices.map((notice, index) => (
            <motion.div
              key={notice.id || index}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className={cn(
                "p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors cursor-pointer border-l-2 border-blue-500"
              )}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  <Megaphone className="w-4 h-4 text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white dark:text-white light:text-gray-900 text-sm truncate">
                    {notice.title}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-600 mt-0.5 line-clamp-2">
                    {notice.content}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-500 light:text-gray-400 mt-1">
                    {formatDate(notice.date)}
                  </p>
                </div>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="text-center py-6 text-gray-400 dark:text-gray-400 light:text-gray-600">
            <Bell className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No notices available</p>
          </div>
        )}
      </div>

      {/* View All Button */}
      {notices.length > 0 && (
        <Link href="/dashboard/notices">
          <Button
            variant="ghost"
            className="w-full mt-4 text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 hover:bg-white/5 dark:hover:bg-white/5 light:hover:bg-gray-100"
          >
            View All Notices
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
      )}
    </div>
  );
}
