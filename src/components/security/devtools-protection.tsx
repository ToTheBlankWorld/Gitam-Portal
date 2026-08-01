"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createInsForgeClient } from "@/lib/insforge/client";
import { getDeviceId, getPlatformLabel } from "@/lib/device-id";

/**
 * Desktop-only DevTools guard.
 *
 * The previous version compared `outerHeight - innerHeight` against a flat
 * 160px threshold. On phones that gap is the browser chrome itself - Android
 * Chrome's omnibox plus the system bars, and iOS Safari's toolbars - so it is
 * routinely 150-300px with no developer tools anywhere. Every mobile visitor
 * tripped the check, got signed out and had their device banned. Two changes
 * fix that: the whole guard is skipped on touch devices, and on desktop the
 * threshold is measured against a baseline captured at mount rather than
 * against zero, so persistent browser chrome never counts as a detection.
 *
 * A detection bans the device fingerprint and the IP for 10 minutes; see
 * src/lib/devtools-ban.ts.
 */

/** Extra chrome, past the baseline, that means a panel was just docked. */
const SIZE_THRESHOLD = 180;

/**
 * Absolute gaps that no desktop browser reaches on its own, used once at mount
 * to catch DevTools that were *already* open when the page loaded. Ordinary
 * chrome is roughly 0-20px wide (window border, scrollbar) and 80-160px tall
 * (tab strip, address bar), so these leave a wide margin. Only ever evaluated
 * on non-touch devices, where those numbers hold.
 */
const INITIAL_WIDTH_GAP = 200;
const INITIAL_HEIGHT_GAP = 300;

interface BanState {
  message: string;
  secondsRemaining: number;
}

function isTouchDevice(): boolean {
  if (typeof window === "undefined") return true;

  const ua = navigator.userAgent;
  if (/Android|iPhone|iPod|Windows Phone|IEMobile|Opera Mini|Mobile|Silk/i.test(ua)) {
    return true;
  }

  // iPadOS 13+ reports a desktop "Macintosh" UA; the touch points give it away.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return true;
  }

  // A touch-screen laptop reports `pointer: coarse` too, and the old check
  // treated that as a phone and skipped the guard entirely on those machines.
  // The distinguishing signal is whether a precise pointer exists *at all*:
  // a phone has none, a touch laptop has its trackpad.
  const coarsePrimary = window.matchMedia("(pointer: coarse)").matches;
  const hasFinePointer = window.matchMedia("(any-pointer: fine)").matches;
  if (coarsePrimary && !hasFinePointer) return true;

  return false;
}

/**
 * The guard runs everywhere, including `next dev` - otherwise there is no way
 * to see it work while building the site.
 *
 * The cost is that opening DevTools during development bans you for 10 minutes
 * like anyone else. To turn it off while working, put this in .env.local and
 * restart the dev server:
 *
 *   NEXT_PUBLIC_DEVTOOLS_GUARD=off
 *
 * Only that exact value disables it, so a missing or misspelt variable fails
 * closed - the guard stays on.
 */
function isGuardDisabled(): boolean {
  return process.env.NEXT_PUBLIC_DEVTOOLS_GUARD === "off";
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function DevToolsProtection() {
  const router = useRouter();
  const [ban, setBan] = useState<BanState | null>(null);

  // createInsForgeClient() returned a new object on every render, and that
  // object was in the effect's dependency array - so the effect tore down and
  // re-ran constantly, stacking a fresh interval and keydown listener each time.
  const insforgeRef = useRef<ReturnType<typeof createInsForgeClient> | null>(null);
  if (insforgeRef.current === null) {
    insforgeRef.current = createInsForgeClient();
  }

  // Guards against a burst of detections firing the sign-out repeatedly.
  const firedRef = useRef(false);

  const handleDetection = useCallback(
    async (detectionMethod: string) => {
      if (firedRef.current) return;
      firedRef.current = true;

      // Shown immediately; the server's exact window replaces it below.
      setBan({
        message:
          "Developer tools were detected. Your session has been ended for security reasons.",
        secondsRemaining: 600,
      });

      try {
        const deviceId = await getDeviceId();

        const response = await fetch("/api/security/devtools", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            devtoolDetected: true,
            deviceId,
            platform: getPlatformLabel(),
            detectionMethod,
            userEmail: localStorage.getItem("userEmail") || null,
          }),
        });

        const data = await response.json();
        if (data?.message) {
          setBan({
            message: data.message,
            secondsRemaining: data.secondsRemaining ?? 600,
          });
        }

        await insforgeRef.current?.auth.signOut();
      } catch (error) {
        console.error("[DevTools] Detection reporting failed:", error);
      }
    },
    []
  );

  // An already-banned device or IP gets the notice on every device type - the
  // detection is desktop-only, but serving a ban is not.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const deviceId = await getDeviceId();
        const response = await fetch(
          `/api/security/devtools?deviceId=${encodeURIComponent(deviceId)}`
        );
        const data = await response.json();

        if (!cancelled && data.blocked) {
          setBan({
            message: data.message,
            secondsRemaining: data.secondsRemaining ?? 600,
          });
        }
      } catch (error) {
        console.error("[DevTools] Ban check failed:", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isGuardDisabled()) return;
    if (isTouchDevice()) return;

    // Baseline = the browser's own chrome with DevTools closed. Anything beyond
    // it by SIZE_THRESHOLD is a docked panel. Recaptured when the page zoom
    // changes, since zoom shifts innerWidth/innerHeight on its own.
    let baseWidthGap = window.outerWidth - window.innerWidth;
    let baseHeightGap = window.outerHeight - window.innerHeight;
    let baseDpr = window.devicePixelRatio;

    // A baseline captured while DevTools is already docked would treat the
    // panel as normal chrome and never fire. Absolute gaps this large mean it
    // was open before the page loaded, so the baseline is not trustworthy.
    const alreadyOpenAtLoad =
      baseWidthGap > INITIAL_WIDTH_GAP || baseHeightGap > INITIAL_HEIGHT_GAP;

    const detectBySize = () => {
      if (window.devicePixelRatio !== baseDpr) {
        baseDpr = window.devicePixelRatio;
        baseWidthGap = window.outerWidth - window.innerWidth;
        baseHeightGap = window.outerHeight - window.innerHeight;
        return false;
      }

      const widthGap = window.outerWidth - window.innerWidth - baseWidthGap;
      const heightGap = window.outerHeight - window.innerHeight - baseHeightGap;

      return widthGap > SIZE_THRESHOLD || heightGap > SIZE_THRESHOLD;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // `e.key` is not always a string. Password managers, IME composition and
      // some media keys dispatch keydown with it undefined, and calling
      // .toLowerCase() on that threw - which killed the handler before it ever
      // reached the check below, taking the whole keyboard path down with it.
      const key = typeof e.key === "string" ? e.key.toLowerCase() : "";
      const isF12 = key === "f12" || e.code === "F12" || e.keyCode === 123;

      const isInspect =
        isF12 ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === "i" || key === "j" || key === "c")) ||
        (e.metaKey && e.altKey && (key === "i" || key === "j" || key === "c" || key === "u")) ||
        // Ctrl+U / Cmd+U - view source.
        ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key === "u");

      if (isInspect) {
        e.preventDefault();
        void handleDetection("keyboard");
      }
    };

    /**
     * Catches DevTools opened in a separate window, which the size check cannot
     * see - an undocked panel leaves the page's own dimensions untouched.
     *
     * When the console renders a DOM element it reads `id` to build the preview
     * line. Nothing else touches that property on a detached image, so the
     * getter firing means a console is open and displaying it.
     */
    let baitRead = false;
    const bait = new Image();
    Object.defineProperty(bait, "id", {
      get() {
        baitRead = true;
        return "";
      },
    });

    const detectByConsole = () => {
      baitRead = false;
      console.log("%c", bait);
      // Keeps the bait from stacking up in the console every tick.
      console.clear();
      return baitRead;
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("contextmenu", handleContextMenu);

    if (alreadyOpenAtLoad) {
      void handleDetection("open-at-load");
      return () => {
        window.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("contextmenu", handleContextMenu);
      };
    }

    const interval = window.setInterval(() => {
      if (detectBySize()) {
        window.clearInterval(interval);
        void handleDetection("window-size");
        return;
      }

      if (detectByConsole()) {
        window.clearInterval(interval);
        void handleDetection("console-open");
      }
    }, 1000);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("contextmenu", handleContextMenu);
      window.clearInterval(interval);
    };
  }, [handleDetection]);

  // Countdown. At zero the ban has lapsed server-side too, so the page reloads
  // itself into a clean state rather than leaving a dead overlay up.
  useEffect(() => {
    if (!ban) return;

    if (ban.secondsRemaining <= 0) {
      firedRef.current = false;
      setBan(null);
      router.replace("/");
      router.refresh();
      return;
    }

    const timer = window.setTimeout(() => {
      setBan((current) =>
        current ? { ...current, secondsRemaining: current.secondsRemaining - 1 } : null
      );
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [ban, router]);

  // Scroll lock belongs to the overlay's lifetime, not to a one-way DOM write.
  useEffect(() => {
    if (!ban) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [ban]);

  if (!ban) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Security notice"
      className="fixed inset-0 z-[9999] grid place-items-center bg-background/85 backdrop-blur-xl px-4"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="glass w-full max-w-sm p-7 sm:p-8 text-center border-destructive/30">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-destructive/10 ring-1 ring-destructive/25">
          <ShieldAlert className="h-7 w-7 text-destructive" />
        </div>

        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Access paused
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          {ban.message}
        </p>

        <div className="mt-6 rounded-xl border border-border/60 bg-foreground/[0.04] px-4 py-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground/70">
            Unlocks in
          </p>
          <p
            className="tnum mt-1.5 text-3xl font-semibold text-foreground"
            aria-live="polite"
          >
            {formatCountdown(ban.secondsRemaining)}
          </p>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground/70">
          Close any developer tools. This page unlocks on its own when the timer
          reaches zero.
        </p>
      </div>
    </div>
  );
}
