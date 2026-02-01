"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  useEffect(() => {
    const handleCallback = async () => {
      try {
        console.log("[AuthCallback] Starting OAuth callback handler");
        
        // Supabase automatically handles the OAuth exchange in the JS client
        // The session should be set in localStorage/cookies automatically
        
        // Wait a moment for the session to be established
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Get the session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        console.log("[AuthCallback] Session retrieved:", session?.user?.email);
        if (error) console.log("[AuthCallback] Session error:", error);

        if (session?.user?.email) {
          console.log("[AuthCallback] Authenticated! Redirecting to home...");
          router.push("/");
        } else {
          console.log("[AuthCallback] No session found, redirecting to home");
          router.push("/");
        }
      } catch (error) {
        console.error("[AuthCallback] Error:", error);
        router.push("/");
      }
    };

    handleCallback();
  }, [router, supabase]);

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#F7AD19] mx-auto mb-4"></div>
        <p className="text-white">Completing authentication...</p>
      </div>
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
