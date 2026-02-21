"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

/**
 * Global server status checker component
 * Checks every 3 seconds and immediately shows offline page if server is down
 * EXCEPTION: Owners can always access - they need to turn server back on
 */
export function ServerStatusChecker() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Pages to always allow - these are public/auth pages where everyone should have access
    const allowedPages = [
      "/",                // Home/Login page
      "/server-off",      // Offline page
      "/auth",            // All auth pages
      "/choice-page",     // Owner selection page
    ];
    
    // Always allow these pages - login and auth flow must work for everyone
    if (allowedPages.some((page) => pathname === page || pathname?.startsWith(page + "/"))) {
      return;
    }

    const checkServer = async () => {
      try {
        const response = await fetch("/api/health");
        if (!response.ok) {
          return; // Keep current state on error
        }

        const data = await response.json();
        
        // If server is disabled, check user role
        if (data.enabled === false) {
          const userRole = localStorage.getItem("userRole");
          
          // Allow owners to bypass offline check - they need access to turn server back on
          if (userRole === "owner") {
            return; // Owner can access everything
          }
          
          // For non-owners, redirect to offline page
          if (!pathname?.startsWith("/server-off")) {
            router.push("/server-off");
          }
        }
      } catch (error) {
        console.error("[ServerStatusChecker] Error:", error);
        // Don't redirect on network error
      }
    };

    // Check immediately on mount
    checkServer();

    // Check every 3 seconds for instant notification
    const interval = setInterval(checkServer, 3000);

    return () => clearInterval(interval);
  }, [router, pathname]);

  return null; // Invisible component
}
