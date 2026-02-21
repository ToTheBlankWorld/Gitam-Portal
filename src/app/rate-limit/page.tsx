"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";

export default function RateLimitPage() {
  const router = useRouter();
  const [resetAt, setResetAt] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch rate limit info
    const userEmail = localStorage.getItem("userEmail");
    if (userEmail) {
      fetch("/api/student/rate-limit", {
        method: "GET",
        headers: { "x-user-email": userEmail },
      })
        .then(res => res.json())
        .then(data => {
          if (data.resetAt) {
            setResetAt(data.resetAt);
          }
        })
        .catch(err => console.error("[Rate Limit] Error:", err))
        .finally(() => setLoading(false));
    }
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-slate-800/80 backdrop-blur border border-slate-700 rounded-2xl p-8 sm:p-12 max-w-md w-full text-center space-y-6"
      >
        {/* Warning Icon */}
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center">
            <AlertCircle className="h-10 w-10 text-orange-500" />
          </div>
        </div>

        {/* Title */}
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">
            Daily Limit Reached
          </h1>
          <p className="text-gray-300 text-base">
            You've reached your daily search limit.
          </p>
        </div>

        {/* Info Box */}
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 space-y-3">
          <p className="text-yellow-400 text-sm font-semibold">
            ⏱️ You can search again after:
          </p>
          <p className="text-white text-lg font-bold">
            {resetAt ? new Date(resetAt).toLocaleString('en-US', { 
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
              timeZone: 'UTC'
            }) + ' UTC' : 'Midnight UTC'}
          </p>
          <p className="text-yellow-300 text-xs">
            Limit: 5 searches per day
          </p>
        </div>

        {/* Message */}
        <div className="text-gray-400 text-sm space-y-2">
          <p>
            You've used all <span className="text-white font-semibold">5 searches</span> for today.
          </p>
          <p>
            Please try again after midnight UTC tomorrow.
          </p>
        </div>

        {/* Buttons */}
        <div className="space-y-3">
          <button
            onClick={handleRefresh}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            ↻ Refresh Page
          </button>
          <button
            onClick={handleLogout}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            Sign Out
          </button>
        </div>
      </motion.div>
    </div>
  );
}
