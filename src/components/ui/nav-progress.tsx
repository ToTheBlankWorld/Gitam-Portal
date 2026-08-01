"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Top-of-page route progress bar. No third-party dependency.
 *
 * The point is that it starts on navigation *intent* - a Link click or a
 * history.pushState from router.push - rather than after the route has already
 * committed. A server component that takes a second to resolve would otherwise
 * leave the user staring at an unchanged page with no feedback.
 *
 * It trickles toward 90% and only completes when the pathname actually changes,
 * with a safety timeout so a cancelled navigation can never strand the bar.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  const activeRef = useRef(false);
  const trickleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const safetyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => {
    const clearTimers = () => {
      if (trickleRef.current) {
        clearInterval(trickleRef.current);
        trickleRef.current = null;
      }
      if (safetyRef.current) {
        clearTimeout(safetyRef.current);
        safetyRef.current = null;
      }
    };

    const finish = () => {
      if (!activeRef.current) return;
      activeRef.current = false;
      clearTimers();
      setProgress(100);
      hideRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 240);
    };
    finishRef.current = finish;

    /**
     * Deferred because Next's router calls history.pushState from inside a
     * useInsertionEffect, and React refuses state updates scheduled from that
     * phase ("useInsertionEffect must not schedule updates"). The ref flag is
     * still set synchronously so overlapping calls are deduped immediately;
     * only the React state lands on the next microtask.
     */
    const start = () => {
      if (activeRef.current) return;
      activeRef.current = true;
      if (hideRef.current) {
        clearTimeout(hideRef.current);
        hideRef.current = null;
      }
      queueMicrotask(() => {
        // A navigation that resolved before the microtask ran needs no bar.
        if (!activeRef.current) return;
        setVisible(true);
        setProgress(10);
      });
      clearTimers();

      // Slows as it climbs, so it never reaches the end on its own.
      trickleRef.current = setInterval(() => {
        setProgress((p) => (p >= 90 ? p : p + Math.max(0.6, (90 - p) / 12)));
      }, 180);

      safetyRef.current = setTimeout(finish, 8000);
    };

    const onClick = (event: MouseEvent) => {
      // Let the browser handle modified clicks and new-tab targets.
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || anchor.target === "_blank") return;
      if (anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same URL means no navigation will happen, so nothing to report.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      start();
    };

    // router.push goes through the history API rather than a click. replaceState
    // is left untouched - it swaps the current entry rather than navigating, and
    // wrapping it only risked clobbering someone else's patch on cleanup.
    const originalPush = history.pushState;
    history.pushState = function (...args) {
      start();
      return originalPush.apply(this, args);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", start);

    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", start);
      history.pushState = originalPush;
      clearTimers();
      if (hideRef.current) clearTimeout(hideRef.current);
    };
  }, []);

  // The route actually committed - wrap up.
  useEffect(() => {
    finishRef.current();
  }, [pathname, search]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 top-0 z-[100] h-0.5 pointer-events-none"
      role="progressbar"
      aria-hidden="true"
    >
      <div
        className="h-full bg-gradient-to-r from-blue-500 via-blue-400 to-sky-300 transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: progress >= 100 ? 0 : 1,
          boxShadow: "0 0 12px rgba(59,130,246,0.8), 0 0 4px rgba(59,130,246,0.6)",
        }}
      />
    </div>
  );
}
