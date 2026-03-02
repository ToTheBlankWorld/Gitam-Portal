"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createInsForgeClient } from "@/lib/insforge/client";
import { AdvancedAuthLoader } from "@/components/effects/advanced-auth-loader";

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
        
        // Wait a moment for the session to be established
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Get the session
        const { data, error } = await insforge.auth.getCurrentSession();
        const session = data?.session;
        
        console.log("[AuthCallback] Session retrieved:", session?.user?.email);
        if (error) console.log("[AuthCallback] Session error:", error);

        if (session?.user?.email) {
          const email = session.user.email;
          const fullName = session.user.profile?.name || email.split("@")[0];
          const photoUrl = session.user.profile?.avatar_url || "";

          console.log("[AuthCallback] User data:", { email, fullName, photoUrl });

          // Save to localStorage for immediate access
          localStorage.setItem("userEmail", email);
          localStorage.setItem("userFullName", fullName);
          localStorage.setItem("userPhoto", photoUrl);
          localStorage.setItem("userRole", "user"); // Default role, will be fetched from DB on choice-page

          console.log("[AuthCallback] Saved to localStorage, redirecting to choice page...");
          router.push("/choice-page");
        } else {
          console.log("[AuthCallback] No session found, redirecting to choice page");
          router.push("/choice-page");
        }
      } catch (error) {
        console.error("[AuthCallback] Error:", error);
        router.push("/choice-page");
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
    <Suspense fallback={<div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center"><p className="text-white">Loading...</p></div>}>
      <AuthCallbackContent />
    </Suspense>
  );
}
