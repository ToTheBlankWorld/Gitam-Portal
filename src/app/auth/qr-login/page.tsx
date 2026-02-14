"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";

function QRLoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const token = searchParams.get("token");
  const stepParam = searchParams.get("step");
  const [step, setStep] = useState<"init" | "signing" | "success" | "error">(
    stepParam === "success" ? "success" : "init"
  );
  const supabase = createClient();

  useEffect(() => {
    if (!token && step === "init") {
      toast({
        title: "Invalid QR Code",
        description: "Token missing. Please scan a valid QR code.",
        variant: "destructive",
      });
      setStep("error");
      setTimeout(() => router.push("/"), 3000);
    }
  }, [token, router, toast, step]);

  const handleGoogleSignIn = async () => {
    setStep("signing");
    try {
      // Always use the current origin since mobile is already on the app
      const redirectUrl = `${window.location.origin}/api/auth/qr-callback?token=${token}`;

      console.log("[QRLogin] Starting Google OAuth");
      console.log("[QRLogin] window.location.href:", window.location.href);
      console.log("[QRLogin] window.location.origin:", window.location.origin);
      console.log("[QRLogin] Redirect URL:", redirectUrl);
      console.log("[QRLogin] Token:", token);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      console.log("[QRLogin] OAuth response - data:", data, "error:", error);

      if (error) {
        throw new Error(error.message);
      }

      // If we reach here without redirect, something's wrong
      console.error("[QRLogin] OAuth called but no redirect occurred");
    } catch (error) {
      setStep("error");
      console.error("[QRLogin] OAuth error:", error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      toast({
        title: "Sign in failed",
        description: errorMsg,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0d0d0d] via-[#1a1a1a] to-[#0d0d0d] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-8 space-y-8 text-center">
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full" />
              <Smartphone className="w-12 h-12 text-blue-400 relative" />
            </div>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-white mb-2">QR Code Login</h1>
            <p className="text-gray-400 text-sm">
              Sign in with your GITAM Google account
            </p>
          </div>

          {step === "init" && (
            <div className="space-y-4">
              <p className="text-gray-300 text-sm">
                Token: <code className="bg-white/10 px-2 py-1 rounded text-xs">{token}</code>
              </p>
              <button
                onClick={() => {
                  console.log("[QRLogin Button] Clicked!");
                  handleGoogleSignIn();
                }}
                disabled={!token}
                className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {step === "signing" && (
            <div className="flex items-center justify-center gap-3 py-4">
              <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
              <p className="text-gray-300">Signing in...</p>
            </div>
          )}

          {step === "success" && (
            <div className="space-y-2 py-4">
              <p className="text-green-400 font-semibold">✓ Authentication Successful!</p>
              <p className="text-gray-400 text-sm">
                Your laptop has been logged in. You can close this window now.
              </p>
            </div>
          )}

          {step === "error" && (
            <div className="space-y-2 py-4">
              <p className="text-red-400 font-semibold">✗ Error</p>
              <p className="text-gray-400 text-sm">
                Something went wrong. Please try again.
              </p>
            </div>
          )}

          <p className="text-xs text-gray-500">
            Opening on desktop?{" "}
            <a href="/" className="text-blue-400 hover:text-blue-300">
              Go to login
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function QRLoginPage() {
  return (
    <Suspense fallback={<Loader2 className="w-8 h-8 animate-spin" />}>
      <QRLoginContent />
    </Suspense>
  );
}
