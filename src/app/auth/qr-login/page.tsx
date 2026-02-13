"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2, Smartphone, QrCode } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";

function QRLoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const sessionId = searchParams.get("session");
  const [step, setStep] = useState<"init" | "signing" | "success" | "error">("init");
  const supabase = createClient();

  useEffect(() => {
    if (!sessionId) {
      toast({
        title: "Invalid QR Code",
        description: "Session ID missing. Please scan a valid QR code.",
        variant: "destructive",
      });
      setStep("error");
      setTimeout(() => router.push("/"), 3000);
      return;
    }

    // Check if already authenticated
    const checkAuth = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user?.email) {
          // Already logged in, proceed to registration step or dashboard
          setStep("success");
          const isValidDomain =
            session.user.email.endsWith("@gitam.in") ||
            session.user.email.endsWith("@student.gitam.edu");
          
          if (!isValidDomain) {
            await supabase.auth.signOut();
            toast({
              title: "Invalid Email Domain",
              description: "Please use your @gitam.in or @student.gitam.edu account",
              variant: "destructive",
            });
            setStep("error");
            setTimeout(() => router.push("/"), 2000);
            return;
          }

          // Redirect to home - the main login page will handle registration step
          setTimeout(() => router.push("/"), 2000);
        }
      } catch (error) {
        console.error("[QRLogin] Auth check error:", error);
      }
    };

    checkAuth();
  }, [sessionId, router, toast, supabase]);

  const handleGoogleSignIn = async () => {
    setStep("signing");
    try {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${appUrl}/auth/qr-callback?session=${sessionId}`,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (error) {
        throw new Error(error.message);
      }
    } catch (error) {
      setStep("init");
      toast({
        title: "Sign in failed",
        description:
          error instanceof Error ? error.message : "Failed to sign in with Google",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0d0d0d] via-[#1a1a1a] to-[#0d0d0d] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-8 space-y-8 text-center">
          {/* Icon */}
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-full blur-xl"></div>
              <div className="relative bg-gradient-to-br from-blue-500 to-purple-500 p-4 rounded-full">
                <Smartphone className="w-8 h-8 text-white" />
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-white">
              {step === "init" && "QR Code Authentication"}
              {step === "signing" && "Signing In..."}
              {step === "success" && "✓ Success!"}
              {step === "error" && "⚠️ Failed"}
            </h1>
            <p className="text-gray-400 text-sm">
              {step === "init" && "Complete login on your mobile device"}
              {step === "signing" && "Wait while we authenticate your account"}
              {step === "success" && "You're logged in on your laptop!"}
              {step === "error" && "Something went wrong. Please try again."}
            </p>
          </div>

          {/* Session ID Display */}
          {step === "init" && (
            <div className="bg-[#252525] border border-[#3a3a3a] rounded-lg p-4 space-y-2">
              <p className="text-xs text-gray-500">Session ID</p>
              <p className="text-lg font-mono text-blue-400 break-all">
                {sessionId?.substring(0, 16)}...
              </p>
            </div>
          )}

          {/* Loading State */}
          {step === "signing" && (
            <div className="flex justify-center py-8">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full blur opacity-25 animate-pulse"></div>
                <div className="relative bg-[#252525] rounded-full flex items-center justify-center w-16 h-16">
                  <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                </div>
              </div>
            </div>
          )}

          {/* Success State */}
          {step === "success" && (
            <div className="flex justify-center py-8">
              <div className="bg-green-500/20 border border-green-500/50 rounded-full p-4">
                <svg
                  className="w-8 h-8 text-green-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
            </div>
          )}

          {/* Error State */}
          {step === "error" && (
            <div className="flex justify-center py-8">
              <div className="bg-red-500/20 border border-red-500/50 rounded-full p-4">
                <svg
                  className="w-8 h-8 text-red-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </div>
            </div>
          )}

          {/* Action Button */}
          {step === "init" && (
            <button
              onClick={handleGoogleSignIn}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition-colors"
            >
              Sign in with Google
            </button>
          )}

          {/* Help Text */}
          <div className="border-t border-[#2a2a2a] pt-4 space-y-3">
            <p className="text-xs text-gray-600">
              {step === "success" 
                ? "✓ You can now close this window" 
                : "Make sure you're using your GITAM Google account"}
            </p>
            {step === "success" && (
              <p className="text-xs text-gray-500">
                Your laptop will automatically log you in
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QRLoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-[#0d0d0d] via-[#1a1a1a] to-[#0d0d0d] flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    }>
      <QRLoginContent />
    </Suspense>
  );
}
