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
    <div className="min-h-screen grid place-items-center px-4 py-8 bg-background">
      <div className="ambient-glow" aria-hidden="true" />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass p-8 sm:p-12 max-w-md w-full text-center space-y-6"
      >
        {/* Warning Icon */}
        <div className="flex justify-center">
          <div className="relative grid place-items-center">
            <div className="absolute inset-0 rounded-full bg-amber-500/25 blur-xl" aria-hidden="true" />
            <div className="relative grid place-items-center w-16 h-16 rounded-full bg-amber-500/10 ring-1 ring-amber-500/30">
              <AlertCircle className="h-7 w-7 text-amber-400" />
            </div>
          </div>
        </div>

        {/* Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-2">
            Daily Limit Reached
          </h1>
          <p className="text-foreground/80 text-base">
            You've reached your daily search limit.
          </p>
        </div>

        {/* Info Box */}
        <div className="rounded-xl bg-amber-500/10 ring-1 ring-amber-500/25 p-4 space-y-2">
          <p className="text-amber-400 text-xs font-medium">
            ⏱️ You can search again after:
          </p>
          <p className="text-lg font-semibold tnum">
            {resetAt ? new Date(resetAt).toLocaleString('en-US', { 
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
              timeZone: 'UTC'
            }) + ' UTC' : 'Midnight UTC'}
          </p>
          <p className="text-amber-300/80 text-xs">
            Limit: 5 searches per day
          </p>
        </div>

        {/* Message */}
        <div className="text-muted-foreground text-sm space-y-2">
          <p>
            You've used all <span className="text-foreground font-medium">5 searches</span> for today.
          </p>
          <p>
            Please try again after midnight UTC tomorrow.
          </p>
        </div>

        {/* Buttons */}
        <div className="space-y-3">
          <button
            onClick={handleRefresh}
            className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-xl transition-colors"
          >
            ↻ Refresh Page
          </button>
          <button
            onClick={handleLogout}
            className="w-full h-11 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-sm font-medium rounded-xl transition-colors"
          >
            Sign Out
          </button>
        </div>
      </motion.div>
    </div>
  );
}
