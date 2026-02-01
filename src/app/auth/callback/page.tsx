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
        // Supabase automatically handles the code exchange
        // Just wait a moment for the session to be established
        
        // Check if we have a code in the URL
        const code = searchParams.get("code");
        if (code) {
          console.log("[AuthCallback] Code found:", code);
          
          // Give Supabase a moment to process the session
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // Get the session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        console.log("[AuthCallback] Session after exchange:", session?.user?.email);
        console.log("[AuthCallback] Error:", error);

        if (session?.user?.email) {
          console.log("[AuthCallback] Authenticated! Redirecting to home...");
          // Redirect back to home where the form will detect the session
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
  }, [router, searchParams, supabase]);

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
