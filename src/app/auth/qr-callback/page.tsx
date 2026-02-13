"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { AdvancedAuthLoader } from "@/components/effects/advanced-auth-loader";

function QRAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session");
  const supabase = createClient();

  useEffect(() => {    console.log("[QRAuthCallback] useEffect triggered, sessionId:", sessionId);
        const handleCallback = async () => {
      try {
        console.log("[QRAuthCallback] Starting QR OAuth callback handler");
        
        if (!sessionId) {
          console.error("[QRAuthCallback] No session ID provided");
          router.push("/");
          return;
        }

        // Wait a moment for the session to be established
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Get the session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        console.log("[QRAuthCallback] Session retrieved:", session?.user?.email);
        if (error) console.log("[QRAuthCallback] Session error:", error);

        if (session?.user?.email) {
          // Validate GITAM email domain
          const isValidDomain = session.user.email.endsWith("@gitam.in") || 
                                session.user.email.endsWith("@student.gitam.edu");
          
          if (!isValidDomain) {
            console.log("[QRAuthCallback] Invalid email domain");
            await supabase.auth.signOut();
            router.push("/?error=invalid_domain");
            return;
          }

          console.log("[QRAuthCallback] Authenticated! Getting full session...");
          
          // Get the full session with all tokens
          const { data: { session: sess } } = await supabase.auth.getSession();
          
          console.log("[QRAuthCallback] Session data retrieved:", {
            hasSession: !!sess,
            hasAccessToken: !!sess?.access_token,
            hasRefreshToken: !!sess?.refresh_token,
            userEmail: sess?.user?.email,
          });
          
          if (sess) {
            console.log("[QRAuthCallback] Session exists, preparing to notify desktop...");
            // Notify the desktop browser that verification is complete with full session
            try {
              console.log("[QRAuthCallback] Sending verification to desktop with sessionId:", sessionId);
              const verifyBody = {
                sessionId,
                session: {
                  access_token: sess.access_token,
                  refresh_token: sess.refresh_token,
                  user: sess.user,
                },
              };
              console.log("[QRAuthCallback] Verify body prepared", {
                hasSessionId: !!verifyBody.sessionId,
                hasAccessToken: !!verifyBody.session?.access_token,
              });
              
              const response = await fetch(`/api/auth/qr/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(verifyBody),
              });

              console.log("[QRAuthCallback] Verification response received:", response.status);
              if (response.ok) {
                console.log("[QRAuthCallback] QR verification sent successfully");
              } else {
                const errorText = await response.text();
                console.error("[QRAuthCallback] Verification response not ok:", response.status, errorText);
              }
            } catch (err) {
              console.error("[QRAuthCallback] Error sending verification:", err);
            }
          } else {
            console.error("[QRAuthCallback] Session is null!");
          }

          // Close this window or redirect
          console.log("[QRAuthCallback] Closing mobile browser window...");
          window.close();
          
          // If window.close() doesn't work, redirect
          if (window.opener) {
            router.push("/dashboard");
          } else {
            router.push("/dashboard");
          }
        } else {
          console.log("[QRAuthCallback] No session found");
          router.push("/");
        }
      } catch (error) {
        console.error("[QRAuthCallback] Error:", error);
        router.push("/");
      }
    };

    handleCallback();
  }, [router, supabase, sessionId]);

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center">
      <AdvancedAuthLoader />
    </div>
  );
}

export default function QRAuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center"><p className="text-white">Loading...</p></div>}>
      <QRAuthCallbackContent />
    </Suspense>
  );
}
