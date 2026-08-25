"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createInsForgeClient } from "@/lib/insforge/client";
import { AdvancedAuthLoader } from "@/components/effects/advanced-auth-loader";
import { persistServerAuthSession } from "@/lib/auth-session";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const handleCallback = async () => {
      try {
        console.log("[AuthCallback] Starting OAuth callback handler");
        
        // Create client inside useEffect to avoid render-phase state updates
        const insforge = createInsForgeClient();
        
        // InsForge automatically handles the OAuth exchange in the JS client
        // The session should be set in localStorage/cookies automatically
        
        // On iOS Safari, wait longer for session to be established (up to 3 seconds with retries)
        let sessionAttempts = 0;
        let session = null;
        const maxAttempts = 6;
        
        while (sessionAttempts < maxAttempts && !session) {
          // Wait before checking
          await new Promise(resolve => setTimeout(resolve, 500));
          sessionAttempts++;
          
          // Get the session
          const { data, error } = await insforge.auth.getCurrentSession();
          session = data?.session;
          
          console.log(`[AuthCallback] Session check attempt ${sessionAttempts}/${maxAttempts}:`, session?.user?.email);
          if (error) console.log(`[AuthCallback] Session error attempt ${sessionAttempts}:`, error);
          
          if (session?.user?.email) {
            break;
          }
        }

        if (session?.user?.email) {
          const email = session.user.email;
          const fullName = session.user.profile?.name || email.split("@")[0];
          const photoUrl = session.user.profile?.avatar_url || "";

          console.log("[AuthCallback] User data:", { email, fullName, photoUrl });

          // This is the only moment we are guaranteed to hold an access token:
          // InsForge keeps it in memory, and its refresh cookie is third-party
          // once deployed, so it will not come back on the next page load.
          // Mirror the identity into a first-party cookie now.
          if (session.accessToken) {
            const mirrored = await persistServerAuthSession(session.accessToken);
            console.log("[AuthCallback] Server session mirrored:", !!mirrored);
          } else {
            console.warn("[AuthCallback] No access token on session - cannot mirror");
          }

          // Save to localStorage for immediate access. Wrapped because Safari
          // private mode throws on write, and a throw here used to skip the
          // redirect entirely.
          try {
            localStorage.setItem("userEmail", email);
            localStorage.setItem("userFullName", fullName);
            localStorage.setItem("userPhoto", photoUrl);
            localStorage.setItem("userRole", "user"); // Default role, will be fetched from DB on choice-page
          } catch (storageError) {
            console.warn("[AuthCallback] localStorage unavailable:", storageError);
          }

          // A fresh sign-in clears the loop guard set by a previous bounce.
          try {
            sessionStorage.removeItem("skipChoiceRedirect");
          } catch {
            /* ignore */
          }

          // Force a small delay to ensure localStorage is synced
          await new Promise(resolve => setTimeout(resolve, 200));

          console.log("[AuthCallback] Saved to localStorage, redirecting to choice page...");
          router.replace("/choice-page");
        } else {
          // No session means the OAuth exchange failed. Sending the user to
          // /choice-page here started the loop: that page bounced straight back
          // to "/" and "/" bounced back again. Go to sign-in and stay there.
          console.log("[AuthCallback] No session found after retries, back to sign-in");
          try {
            sessionStorage.setItem("skipChoiceRedirect", "1");
          } catch {
            /* ignore */
          }
          router.replace("/");
        }
      } catch (error) {
        console.error("[AuthCallback] Error:", error);
        try {
          sessionStorage.setItem("skipChoiceRedirect", "1");
        } catch {
          /* ignore */
        }
        router.replace("/");
      }
    };

    handleCallback();
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
      <AdvancedAuthLoader />
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center"><p className="text-foreground">Loading...</p></div>}>
      <AuthCallbackContent />
    </Suspense>
  );
}
