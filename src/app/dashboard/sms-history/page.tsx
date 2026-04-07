"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  MessageCircle,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SMSMessage } from "@/lib/gitam/mobile-api";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function SMSMessagesSkeleton() {
  return (
    <div className="space-y-3">
      <SkeletonBox width={120} height={14} rounded="sm" />
      {[...Array(5)].map((_, i) => (
        <div key={i} className="p-4 rounded-lg bg-white/5 border border-white/10 space-y-3">
          <div className="flex items-start gap-3">
            <SkeletonBox width={20} height={20} rounded="sm" className="mt-0.5" />
            <div className="flex-1 space-y-2">
              <SkeletonBox width="90%" height={16} rounded="sm" />
              <SkeletonBox width="70%" height={14} rounded="sm" />
            </div>
          </div>
          <div className="flex items-center gap-2 ml-8">
            <SkeletonBox width={14} height={14} rounded="sm" />
            <SkeletonBox width={140} height={12} rounded="sm" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SMSHistoryPage() {
  const [messages, setMessages] = useState<SMSMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<number>(6);
  const [currentSemester, setCurrentSemester] = useState<number>(6);

  // Fetch current semester from student profile
  useEffect(() => {
    const fetchStudentProfile = async () => {
      try {
        const response = await fetch("/api/v2/student/profile");
        const data = await response.json();
        const sem = data.profile?.semester || data.semester || 6;
        const semNum = parseInt(String(sem), 10) || 6;
        setCurrentSemester(semNum);
        setSelectedSemester(semNum);
      } catch {
        setCurrentSemester(6);
        setSelectedSemester(6);
      }
    };
    
    fetchStudentProfile();
  }, []);

  useEffect(() => {
    fetchSMSHistory();
  }, [selectedSemester]);

  const fetchSMSHistory = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/v2/student/sms-history?semester=${selectedSemester}`);
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to fetch SMS history");
        return;
      }

      if (data.success && data.data) {
        setMessages(data.data);
      } else {
        setError(data.error || "Failed to fetch SMS history");
      }
    } catch (err) {
      setError(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchSMSHistory();
  };

  const formatDate = (dateString: string) => {
    try {
      // Handle format like "Feb  3 2026  8:01PM"
      const cleanDate = dateString.replace(/\s+/g, ' ').trim();
      const date = new Date(cleanDate);
      
      if (isNaN(date.getTime())) {
        // Return original if parsing fails
        return dateString;
      }
      
      return date.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-500/10 rounded-lg">
            <MessageCircle className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white dark:text-white light:text-gray-900">
              SMS History
            </h1>
            <p className="text-gray-400 dark:text-gray-400 light:text-gray-600">
              View all SMS notifications from GITAM
            </p>
          </div>
        </div>
        <Button
          onClick={handleRefresh}
          disabled={loading}
          className="gap-2"
          variant="outline"
        >
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          Refresh
        </Button>
      </motion.div>

      {/* Semester Selector */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex items-center gap-3"
      >
        <label className="text-sm font-medium text-gray-300 dark:text-gray-300 light:text-gray-700">
          Semester:
        </label>
        <select
          value={selectedSemester}
          onChange={(e) => setSelectedSemester(parseInt(e.target.value, 10))}
          className={cn(
            "px-4 py-2 rounded-lg bg-white/5 dark:bg-white/5 light:bg-gray-100",
            "border border-white/10 dark:border-white/10 light:border-gray-300",
            "text-white dark:text-white light:text-gray-900",
            "focus:outline-none focus:ring-2 focus:ring-blue-500",
            "transition-colors"
          )}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
            <option key={sem} value={sem} className="bg-gray-900 text-white dark:bg-gray-900 dark:text-white light:bg-white light:text-gray-900">
              Semester {sem}
            </option>
          ))}
        </select>
      </motion.div>

      {/* Loading State */}
      {loading && !messages.length && (
        <SMSMessagesSkeleton />
      )}

      {/* Error State */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "p-4 rounded-lg flex items-center gap-3",
            "bg-red-500/10 dark:bg-red-500/10 light:bg-red-50",
            "border border-red-500/20 dark:border-red-500/20 light:border-red-200"
          )}
        >
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <p className="text-red-400 dark:text-red-400 light:text-red-600">
            {error}
          </p>
        </motion.div>
      )}

      {/* Messages List */}
      {messages.length > 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="space-y-3"
        >
          <div className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600 mb-4">
            Showing {messages.length} message{messages.length !== 1 ? "s" : ""}
          </div>
          
          {messages.map((message, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className={cn(
                "p-4 rounded-lg border transition-all hover:border-blue-500/50",
                "bg-white/5 dark:bg-white/5 light:bg-gray-100",
                "border-white/10 dark:border-white/10 light:border-gray-300"
              )}
            >
              {/* Header */}
              <div className="flex items-start gap-3 mb-2">
                <MessageSquare className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-gray-300 dark:text-gray-300 light:text-gray-700">
                      SMS Notification
                    </span>
                    <span className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-500 light:text-gray-500 ml-auto">
                      <Calendar className="w-3 h-3" />
                      {formatDate(message.date_and_time)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Message Content */}
              <div className="ml-8 text-sm text-gray-300 dark:text-gray-300 light:text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                {message.sms_description}
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : !loading && !error ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "p-8 rounded-lg text-center",
            "bg-white/5 dark:bg-white/5 light:bg-gray-100",
            "border border-white/10 dark:border-white/10 light:border-gray-300"
          )}
        >
          <MessageSquare className="w-12 h-12 text-gray-500 dark:text-gray-500 light:text-gray-400 mx-auto mb-3" />
          <p className="text-gray-400 dark:text-gray-400 light:text-gray-600">
            No SMS messages found for Semester {selectedSemester}
          </p>
        </motion.div>
      ) : null}
    </div>
  );
}
