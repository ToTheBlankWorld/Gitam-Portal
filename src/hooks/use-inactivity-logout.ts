import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 minutes in milliseconds
const WARNING_THRESHOLD = 5 * 60 * 1000; // Show warning at 5 minutes remaining

export function useInactivityLogout() {
  const router = useRouter();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [showWarning, setShowWarning] = useState(false);

  useEffect(() => {
    const resetInactivityTimer = () => {
      lastActivityRef.current = Date.now();
      setTimeRemaining(null);
      setShowWarning(false);

      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Clear existing timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      // Set new timeout
      timeoutRef.current = setTimeout(async () => {
        console.log("[Inactivity] User inactive for 15 minutes, logging out...");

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

      // Set up countdown timer
      timerRef.current = setInterval(() => {
        const timeElapsed = Date.now() - lastActivityRef.current;
        const remaining = Math.max(0, INACTIVITY_TIMEOUT - timeElapsed);
        const remainingSeconds = Math.ceil(remaining / 1000);
        
        setTimeRemaining(remainingSeconds);

        // Show warning when 2 minutes remaining
        if (remaining <= WARNING_THRESHOLD && remaining > 0) {
          setShowWarning(true);
        } else {
          setShowWarning(false);
        }
      }, 1000);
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

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [router]);

  return { timeRemaining, showWarning };
}
