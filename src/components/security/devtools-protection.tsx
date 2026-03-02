"use client";

import { useEffect } from "react";
import { createInsForgeClient } from "@/lib/insforge/client";
import { useRouter } from "next/navigation";

export function DevToolsProtection() {
  const router = useRouter();
  const insforge = createInsForgeClient();

  useEffect(() => {
    const checkDevTools = async () => {
      // Check if IP is already blocked
      try {
        const blockCheck = await fetch("/api/security/devtools");
        const blockData = await blockCheck.json();
        
        if (blockData.blocked) {
          showWarning(blockData.message);
          return;
        }
      } catch (error) {
        console.error("Block check error:", error);
      }

      // Block right-click context menu (silently, without showing warning)
      const handleContextMenu = (e: MouseEvent) => {
        e.preventDefault();
        return false;
      };

      // Multiple detection methods
      const detectDevTools = () => {
        // Skip detection on Safari - too many false positives
        const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
        if (isSafari) return false;

        // Method 1: Check opening size (disabled for Safari)
        const threshold = 160;
        if (
          window.outerHeight - window.innerHeight > threshold ||
          window.outerWidth - window.innerWidth > threshold
        ) {
          return true;
        }

        // Method 2: Debugger statement detection (very unreliable, skip)
        // This causes false positives on Safari, so we'll skip it entirely

        return false;
      };

      // Method 3: Keyboard shortcut detection
      const handleKeyDown = (e: KeyboardEvent) => {
        // Detect Safari to avoid false positives
        const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
        
        // F12 (Not on Safari as it's used for other purposes)
        if (e.key === "F12" && !isSafari) {
          e.preventDefault();
          handleDevToolsDetection();
          return;
        }

        // Ctrl+Shift+I or Cmd+Option+I (Not on Safari)
        if (!isSafari && (
          (e.ctrlKey && e.shiftKey && e.key === "I") ||
          (e.metaKey && e.altKey && e.key === "I")
        )) {
          e.preventDefault();
          handleDevToolsDetection();
          return;
        }

        // Ctrl+Shift+J or Cmd+Option+J (Console) - Not on Safari
        if (!isSafari && (
          (e.ctrlKey && e.shiftKey && e.key === "J") ||
          (e.metaKey && e.altKey && e.key === "J")
        )) {
          e.preventDefault();
          handleDevToolsDetection();
          return;
        }

        // Ctrl+Shift+C or Cmd+Option+C (Inspector) - Not on Safari
        if (!isSafari && (
          (e.ctrlKey && e.shiftKey && e.key === "C") ||
          (e.metaKey && e.altKey && e.key === "C")
        )) {
          e.preventDefault();
          handleDevToolsDetection();
          return;
        }

        // Safari-specific: Cmd+Option+U (View Source) - Only detect this on Safari
        if (isSafari && e.metaKey && e.altKey && e.key === "u") {
          e.preventDefault();
          handleDevToolsDetection();
          return;
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("contextmenu", handleContextMenu);

      // Periodic check
      const interval = setInterval(() => {
        if (detectDevTools()) {
          handleDevToolsDetection();
          clearInterval(interval);
        }
      }, 1000);

      return () => {
        window.removeEventListener("keydown", handleKeyDown);
        window.removeEventListener("contextmenu", handleContextMenu);
        clearInterval(interval);
      };
    };

    const handleDevToolsDetection = async () => {
      try {
        // Notify server
        await fetch("/api/security/devtools", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ devtoolDetected: true }),
        });

        // Sign out user
        await insforge.auth.signOut();

        // Show warning and redirect
        showWarning("DevTools or Inspector detected! Your session has been terminated for security reasons.");
        
        setTimeout(() => {
          router.push("/");
        }, 3000);
      } catch (error) {
        console.error("DevTools detection error:", error);
      }
    };

    checkDevTools();
  }, [router, insforge]);

  return null;
}

function showWarning(message: string) {
  const overlay = document.createElement("div");
  overlay.id = "devtools-warning";
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.95);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    backdrop-filter: blur(5px);
  `;

  const warningBox = document.createElement("div");
  warningBox.style.cssText = `
    background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);
    border: 2px solid #ef4444;
    border-radius: 12px;
    padding: 40px;
    max-width: 500px;
    text-align: center;
    color: white;
    box-shadow: 0 0 40px rgba(239, 68, 68, 0.3);
  `;

  warningBox.innerHTML = `
    <div style="font-size: 48px; margin-bottom: 20px;">⚠️</div>
    <h1 style="font-size: 28px; font-weight: bold; margin-bottom: 15px; color: #ef4444;">
      DevTools Detected!
    </h1>
    <p style="font-size: 16px; margin-bottom: 20px; color: #ccc;">
      ${message}
    </p>
    <p style="font-size: 14px; color: #999;">
      Your IP has been blocked for 5 minutes. Please close all developer tools and try again later.
    </p>
  `;

  overlay.appendChild(warningBox);
  document.body.appendChild(overlay);

  // Prevent interaction
  document.body.style.overflow = "hidden";
}
