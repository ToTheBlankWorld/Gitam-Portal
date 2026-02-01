import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const INACTIVITY_TIMEOUT = 1 * 60 * 1000; // 1 minute in milliseconds

export function useInactivityLogout() {
  const router = useRouter();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    const resetInactivityTimer = () => {
      lastActivityRef.current = Date.now();

      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Set new timeout
      timeoutRef.current = setTimeout(async () => {
        console.log("[Inactivity] User inactive for 1 minute, logging out...");

        try {
          // Clear localStorage cache
          const keys = Object.keys(localStorage).filter((k) =>
            k.startsWith("glearn_")
          );
          keys.forEach((k) => localStorage.removeItem(k));

          // Clear sessionStorage
          sessionStorage.clear();

          // Call logout endpoint
          await fetch("/api/auth/logout", { method: "POST" });
        } catch (error) {
          console.error("[Inactivity] Logout error:", error);
        }

        // Redirect to home
        router.push("/");
      }, INACTIVITY_TIMEOUT);
    };

    // Track user activity
    const events = [
      "mousedown",
      "mousemove",
      "keypress",
      "scroll",
      "touchstart",
      "click",
    ];

    events.forEach((event) => {
      window.addEventListener(event, resetInactivityTimer);
    });

    // Initial timer setup
    resetInactivityTimer();

    return () => {
      // Cleanup
      events.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer);
      });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [router]);
}
