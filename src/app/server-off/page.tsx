"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ServerOffPage() {
  const router = useRouter();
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

  return (
    <div className="min-h-screen bg-background grid place-items-center px-4">
      <div className="ambient-glow" aria-hidden="true" />
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 z-50">
        <AnimatedThemeToggler />
      </div>

      <div className="w-full max-w-md">
        <div className="glass p-8 space-y-6 text-center page-enter">
          {/* Icon */}
          <div className="flex justify-center">
            <div className="relative grid place-items-center">
              <div className="absolute inset-0 rounded-full bg-red-500/25 blur-xl" aria-hidden="true" />
              <div className="relative grid place-items-center w-16 h-16 rounded-full bg-red-500/10 ring-1 ring-red-500/30">
                <AlertTriangle className="w-7 h-7 text-red-400" />
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">Server maintenance</h1>
            <p className="text-muted-foreground">
              The server has been temporarily turned off.
            </p>
          </div>

          {/* Message */}
          <div className="p-4 rounded-xl bg-amber-500/10 ring-1 ring-amber-500/25 text-left">
            <p className="text-sm text-amber-200/90">
              {offlineMessage}
            </p>
            <p className="text-xs text-muted-foreground mt-3 pt-3 border-t border-amber-500/20">
              Turned off by <span className="text-amber-300 font-medium">Owner</span>
            </p>
          </div>

          {/* Buttons */}
          <div className="space-y-3">
            <Button
              onClick={handleRefresh}
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh Page
            </Button>
          </div>

          <p className="text-xs text-muted-foreground/70">
            Page will automatically refresh when server is back online
          </p>
        </div>
      </div>
    </div>
  );
}
