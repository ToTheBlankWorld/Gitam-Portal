"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { AlertTriangle, RefreshCw, LogOut } from "lucide-react";
import { createInsForgeClient } from "@/lib/insforge/client";

export default function ServerOffPage() {
  const router = useRouter();
  const insforge = createInsForgeClient();
  const [offlineMessage, setOfflineMessage] = useState("We're conducting scheduled maintenance. Please check back shortly.");

  useEffect(() => {
    // Fetch the custom offline message
    const fetchOfflineMessage = async () => {
      try {
        const response = await fetch("/api/admin/server-settings");
        const data = await response.json();
        if (data.offlineMessage) {
          setOfflineMessage(data.offlineMessage);
        }
      } catch (error) {
        console.error("Error fetching offline message:", error);
      }
    };

    fetchOfflineMessage();

    // Check if server is back online every 5 seconds
    const interval = setInterval(async () => {
      try {
        const response = await fetch("/api/health");
        const data = await response.json();
        if (data.enabled) {
          router.push("/");
        }
      } catch (error) {
        // Server still offline
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [router]);

  const handleRefresh = () => {
    window.location.reload();
  };

  const handleSignOut = async () => {
    try {
      await insforge.auth.signOut();
      localStorage.removeItem("ownerChosenGRepo");
      localStorage.removeItem("userRole");
      localStorage.removeItem("userEmail");
      localStorage.removeItem("userPhoto");
      localStorage.removeItem("userFullName");
      router.push("/");
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <div className="min-h-screen bg-black dark:bg-black light:bg-white flex items-center justify-center px-4">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 z-50">
        <AnimatedThemeToggler />
      </div>

      <div className="w-full max-w-md">
        <div className="rounded-xl border border-white/10 dark:border-white/10 light:border-gray-300 bg-chitti-dark-light dark:bg-chitti-dark-light light:bg-gray-100 p-8 space-y-6 text-center">
          {/* Icon */}
          <div className="flex justify-center">
            <div className="p-4 bg-red-500/20 rounded-full">
              <AlertTriangle className="w-12 h-12 text-red-400" />
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-white dark:text-white light:text-gray-900">Server Maintenance</h1>
            <p className="text-gray-400 dark:text-gray-400 light:text-gray-600">
              The server has been temporarily turned off.
            </p>
          </div>

          {/* Message */}
          <div className="p-4 bg-yellow-500/10 dark:bg-yellow-500/10 light:bg-yellow-100 border border-yellow-500/30 dark:border-yellow-500/30 light:border-yellow-300 rounded-lg">
            <p className="text-sm text-yellow-200 dark:text-yellow-200 light:text-yellow-800">
              {offlineMessage}
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-600 mt-3 pt-3 border-t border-yellow-500/20 dark:border-yellow-500/20 light:border-yellow-300">
              Turned off by <span className="text-yellow-200 dark:text-yellow-200 light:text-yellow-800 font-semibold">Owner</span>
            </p>
          </div>

          {/* Buttons */}
          <div className="space-y-3">
            <Button
              onClick={handleRefresh}
              className="w-full bg-blue-600 hover:bg-blue-700 h-11 flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-5 h-5" />
              Refresh Page
            </Button>

            <Button
              onClick={handleSignOut}
              className="w-full bg-red-600 hover:bg-red-700 h-11 flex items-center justify-center gap-2"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </Button>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-500 light:text-gray-600">
            Page will automatically refresh when server is back online
          </p>
        </div>
      </div>
    </div>
  );
}
