"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, AlertCircle, CheckCircle2, Mail, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { LayoutTextFlip } from "@/components/ui/layout-text-flip";
import { QRSignIn } from "@/components/auth/qr-signin";

const regnoSchema = z.object({
  regdno: z
    .string()
    .min(1, "Registration number is required")
    .regex(/^[a-zA-Z0-9]+$/, "Enter a valid registration number"),
});

type RegnoFormData = z.infer<typeof regnoSchema>;

export function LoginForm() {
  const [step, setStep] = useState<"google-signin" | "regdno" | "qr-signin">("google-signin");
  const [signinMethod, setSigninMethod] = useState<"google" | "qr">("google");
  const [isLoading, setIsLoading] = useState(false);
  const [loginStatus, setLoginStatus] = useState<"idle" | "success" | "error">("idle");
  const [userEmail, setUserEmail] = useState<string>("");
  const [shouldRender, setShouldRender] = useState(true);
  const router = useRouter();
  const { toast } = useToast();
  const supabase = createClient();

  // Check if user is already logged in as owner and redirect
  useEffect(() => {
    const checkOwnerRedirect = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session?.user?.email) {
          console.log("[LoginForm] Session exists:", session.user.email);
          
          // Check if user chose G-Repo from choice page (and stay in G-Repo mode)
          const ownerChosenGRepo = localStorage.getItem("ownerChosenGRepo");
          if (ownerChosenGRepo === "true") {
            console.log("[LoginForm] User is in G-Repo mode, showing regdno form...");
            setUserEmail(session.user.email);
            setStep("regdno");
            setShouldRender(true);
            return;
          }
          
          // Check if user role is owner in localStorage
          const userRole = localStorage.getItem("userRole");
          if (userRole === "owner") {
            console.log("[LoginForm] Owner detected from localStorage, redirecting to choice...");
            setShouldRender(false);
            router.push("/owner-choice");
            return;
          }

          // Otherwise show regdno form
          setUserEmail(session.user.email);
          setStep("regdno");
          setShouldRender(true);
        } else {
          setShouldRender(true);
        }
      } catch (error) {
        console.error("[LoginForm] Error in checkOwnerRedirect:", error);
        setShouldRender(true);
      }
    };

    checkOwnerRedirect();
  }, [supabase, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegnoFormData>({
    resolver: zodResolver(regnoSchema),
    defaultValues: {
      regdno: "",
    },
  });

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setLoginStatus("idle");

    try {
      // Step 1: Always start with account picker
      console.log("[LoginForm] Starting OAuth with account picker...");
      
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${appUrl}/auth/callback`,
          queryParams: {
            access_type: "offline",
            // Always use select_account first to show account picker
            prompt: "select_account",
          },
        },
      });

      if (error) {
        throw new Error(error.message);
      }
    } catch (error) {
      setLoginStatus("error");
      toast({
        title: "Sign in failed",
        description:
          error instanceof Error ? error.message : "Failed to sign in with Google",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleQRAuthSuccess = async (email: string, session: any) => {
    console.log("[LoginForm] QR Auth Success for:", email);
    console.log("[LoginForm] Received session data:", {
      access_token: session.access_token?.substring(0, 20) + "...",
      refresh_token: session.refresh_token?.substring(0, 20) + "...",
      user: session.user?.email,
    });
    
    try {
      // First, sign out any existing session to ensure clean state
      console.log("[LoginForm] Clearing any existing sessions...");
      await supabase.auth.signOut();
      
      // Wait a moment
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Set the session on the desktop browser using the mobile's session data
      console.log("[LoginForm] Setting new session on desktop...");
      const { error: setSessionError } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });

      if (setSessionError) {
        console.error("[LoginForm] Error setting session:", setSessionError);
        toast({
          title: "Login failed",
          description: "Failed to establish login session. Please try again.",
          variant: "destructive",
        });
        handleQRAuthError("Failed to establish login session");
        return;
      }

      console.log("[LoginForm] Session set, waiting for verification...");
      
      // Wait a moment for the session to propagate and be saved
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Verify the session is actually set
      const { data: { session: verifySession }, error: verifyError } = await supabase.auth.getSession();
      console.log("[LoginForm] Session verification:", {
        exists: !!verifySession,
        email: verifySession?.user?.email,
        error: verifyError?.message,
        accessTokenExists: !!verifySession?.access_token,
      });

      if (!verifySession?.user?.email) {
        console.error("[LoginForm] Session verification failed - no user email");
        console.error("[LoginForm] Full verification session:", verifySession);
        toast({
          title: "Login failed",
          description: "Session could not be verified. Please try again.",
          variant: "destructive",
        });
        handleQRAuthError("Session verification failed");
        return;
      }

      console.log("[LoginForm] Session established and verified on desktop!");
      
      // Store user data
      setUserEmail(email);
      localStorage.setItem("userEmail", email);
      
      if (session.user?.user_metadata?.avatar_url) {
        localStorage.setItem("userPhoto", session.user.user_metadata.avatar_url);
      }
      if (session.user?.user_metadata?.full_name) {
        localStorage.setItem("userFullName", session.user.user_metadata.full_name);
      }

      console.log("[LoginForm] Moving to registration number step");
      // Move to registration number step
      setStep("regdno");
    } catch (error) {
      console.error("[LoginForm] QR Auth error:", error);
      toast({
        title: "Login failed",
        description: error instanceof Error ? error.message : "Authentication failed",
        variant: "destructive",
      });
      handleQRAuthError("Failed to complete authentication");
    }
  };

  const handleQRAuthError = (error: string) => {
    console.error("[LoginForm] QR Auth Error:", error);
    setSigninMethod("google");
    toast({
      title: "QR Sign In failed",
      description: error,
      variant: "destructive",
    });
  };

  // Check if user is authenticated with Google
  useEffect(() => {
    const checkAuth = async () => {
      try {
        console.log("[LoginForm] Checking auth session...");
        
        // Refresh session to ensure we have the latest
        await supabase.auth.refreshSession();
        
        const {
          data: { session },
        } = await supabase.auth.getSession();

        console.log("[LoginForm] Session:", session?.user?.email);

        if (session?.user?.email) {
          // Check if email is @gitam.in or @student.gitam.edu
          const isValidDomain = session.user.email.endsWith("@gitam.in") || session.user.email.endsWith("@student.gitam.edu");
          if (!isValidDomain) {
            console.log("[LoginForm] Invalid email domain");
            toast({
              title: "Invalid email domain",
              description: "Please sign in with your @gitam.in or @student.gitam.edu email address",
              variant: "destructive",
            });
            await supabase.auth.signOut();
            return;
          }

          // Check if user is owner from users table
          try {
            const { data: userData } = await supabase
              .from("users")
              .select("role")
              .eq("email", session.user.email)
              .single();

            if (userData?.role === "owner") {
              // Check if owner chose G-Repo mode
              const ownerChosenGRepo = localStorage.getItem("ownerChosenGRepo");
              if (ownerChosenGRepo === "true") {
                console.log("[LoginForm] Owner in G-Repo mode, showing regdno form");
                setUserEmail(session.user.email);
                setStep("regdno");
                return;
              }

              console.log("[LoginForm] Owner detected, redirecting to owner choice");
              setUserEmail(session.user.email);
              localStorage.setItem("userEmail", session.user.email);
              if (session.user.user_metadata?.avatar_url) {
                localStorage.setItem("userPhoto", session.user.user_metadata.avatar_url);
              }
              if (session.user.user_metadata?.full_name) {
                localStorage.setItem("userFullName", session.user.user_metadata.full_name);
              }
              localStorage.setItem("userRole", "owner");
              setShouldRender(false);
              router.push("/owner-choice");
              return;
            }
          } catch (error) {
            console.error("[LoginForm] Error checking user role:", error);
          }

          console.log("[LoginForm] Checking server status before showing regdno form...");
          // Check server status
          try {
            const healthResponse = await fetch("/api/health");
            const healthData = await healthResponse.json();
            
            if (!healthData.enabled) {
              console.log("[LoginForm] Server is off, redirecting to maintenance page");
              setShouldRender(false);
              router.push("/server-off");
              return;
            }
          } catch (error) {
            console.error("[LoginForm] Error checking server status:", error);
          }

          console.log("[LoginForm] Setting step to regdno");
          setUserEmail(session.user.email);
          // Store email, photo, and full name for dashboard
          localStorage.setItem("userEmail", session.user.email);
          if (session.user.user_metadata?.avatar_url) {
            localStorage.setItem("userPhoto", session.user.user_metadata.avatar_url);
          }
          if (session.user.user_metadata?.full_name) {
            localStorage.setItem("userFullName", session.user.user_metadata.full_name);
          }
          setStep("regdno");
        }
      } catch (error) {
        console.error("Auth check error:", error);
      }
    };

    // Initial check
    checkAuth();

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("[LoginForm] Auth event:", event, session?.user?.email);
      
      if (session?.user?.email) {
        const isValidDomain = session.user.email.endsWith("@gitam.in") || session.user.email.endsWith("@student.gitam.edu");
        if (!isValidDomain) {
          console.log("[LoginForm] Invalid email domain in listener");
          toast({
            title: "Invalid email domain",
            description: "Please sign in with your @gitam.in or @student.gitam.edu email address",
            variant: "destructive",
          });
          await supabase.auth.signOut();
          return;
        }

        console.log("[LoginForm] Setting step to regdno from listener");
        setUserEmail(session.user.email);
        // Store email, photo, and full name for dashboard
        localStorage.setItem("userEmail", session.user.email);
        if (session.user.user_metadata?.avatar_url) {
          localStorage.setItem("userPhoto", session.user.user_metadata.avatar_url);
        }
        if (session.user.user_metadata?.full_name) {
          localStorage.setItem("userFullName", session.user.user_metadata.full_name);
        }
        setStep("regdno");
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [supabase, toast]);

  const onRegdnoSubmit = async (data: RegnoFormData) => {
    setIsLoading(true);
    setLoginStatus("idle");

    try {
      // SPECIAL CHECK: Block the legendary registration number
      if (data.regdno === "2023001127") {
        toast({
          title: "⚠️ Access Denied",
          description: "U CAN'T SEE THE LEGENDS INFO",
          variant: "destructive",
        });
        setLoginStatus("error");
        setIsLoading(false);
        return;
      }

      console.log("[LoginForm] Submitting registration number:", data.regdno);
      
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        throw new Error("Not authenticated");
      }

      console.log("[LoginForm] Session user:", session.user.email);

      // Store registration number in Supabase user metadata
      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          regdno: data.regdno,
        },
      });

      if (updateError) {
        console.error("[LoginForm] Supabase update error:", updateError);
        throw new Error(updateError.message);
      }

      console.log("[LoginForm] User metadata updated with regdno");

      // Store in cookies for compatibility with existing code
      console.log("[LoginForm] Calling API callback...");
      const fullName = localStorage.getItem("userFullName") || "";
      const response = await fetch("/api/auth/callback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          regdno: data.regdno,
          email: userEmail,
          fullName: fullName,
        }),
      });

      console.log("[LoginForm] API response status:", response.status);
      console.log("[LoginForm] API response headers:", response.headers);
      
      const result = await response.json();
      console.log("[LoginForm] API result object:", result);
      console.log("[LoginForm] API result keys:", Object.keys(result));

      if (!response.ok) {
        console.error("[LoginForm] API error:", result);
        console.error("[LoginForm] Error details:", result.error, result.details);
        throw new Error(result.error || "Failed to complete registration");
      }

      // Check if user is banned
      if (result.is_banned) {
        toast({
          title: "⛔ Account Banned",
          description: "Your account has been banned by the owner. Contact support for more information.",
          variant: "destructive",
        });
        setLoginStatus("error");
        setIsLoading(false);
        return;
      }

      // Store user role in localStorage for sidebar access control
      if (result.role) {
        localStorage.setItem("userRole", result.role);
        console.log("[LoginForm] Stored user role:", result.role);
      }

      console.log("[LoginForm] Registration successful!");
      setLoginStatus("success");

      // Store email in localStorage for next login
      localStorage.setItem("user_email", userEmail);
      console.log("[LoginForm] Stored email in localStorage for next login");

      toast({
        title: "Welcome! 👋",
        description: `Logged in as ${userEmail}`,
      });

      setTimeout(() => {
        console.log("[LoginForm] User role:", result.role);
        
        // Check if owner is in G-Repo mode
        const ownerChosenGRepo = localStorage.getItem("ownerChosenGRepo");
        
        // If user is owner and NOT in G-Repo mode, redirect to choice page
        if (result.role === "owner" && ownerChosenGRepo !== "true") {
          console.log("[LoginForm] Owner detected, redirecting to owner choice...");
          router.push("/owner-choice");
        } else {
          console.log("[LoginForm] Redirecting to dashboard...");
          router.push("/dashboard");
        }
      }, 800);
    } catch (error) {
      console.error("[LoginForm] Submit error:", error);
      setLoginStatus("error");
      toast({
        title: "Registration failed",
        description:
          error instanceof Error ? error.message : "Failed to register registration number",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {!shouldRender ? (
        // Show loading screen while redirecting
        <motion.div
          className="w-full max-w-sm mx-auto px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 shadow-2xl border border-white/20 flex flex-col items-center justify-center gap-4 min-h-[300px]">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-400"></div>
            <p className="text-gray-300 dark:text-gray-300 light:text-gray-700 text-center">Redirecting...</p>
          </div>
        </motion.div>
      ) : (
        <motion.div
          className="w-full max-w-sm mx-auto px-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 sm:p-8 shadow-2xl border border-white/20">
        {/* Logo */}
        <div className="flex justify-center mb-6">
          <Image
            src="/gitamrepo_1.svg"
            alt="GitamRepo"
            width={80}
            height={80}
            priority
          />
        </div>

        {/* Title */}
        <div className="text-center mb-6">
          <div className="flex flex-col gap-2 items-center justify-center">
            <LayoutTextFlip
              text="Welcome to"
              words={["G-Repo", "Your Campus Hub", "Study Smarter"]}
              duration={2500}
            />
          </div>
          <p className="text-gray-400 text-sm mt-3">
            {step === "google-signin"
              ? ""
              : "Enter your registration number"}
          </p>
        </div>

        {/* Step 1: Google Sign In */}
        {step === "google-signin" && (
          <motion.div
            key="google"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            {/* Sign In Method Tabs */}
            <div className="flex gap-2 bg-white/5 p-1 rounded-lg mb-4">
              <button
                onClick={() => setSigninMethod("google")}
                className={cn(
                  "flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all flex items-center justify-center gap-2",
                  signinMethod === "google"
                    ? "bg-white/20 text-white"
                    : "text-gray-400 hover:text-white"
                )}
              >
                <Mail className="w-4 h-4" />
                Google
              </button>
              <button
                onClick={() => setSigninMethod("qr")}
                className={cn(
                  "flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all flex items-center justify-center gap-2",
                  signinMethod === "qr"
                    ? "bg-white/20 text-white"
                    : "text-gray-400 hover:text-white"
                )}
              >
                <QrCode className="w-4 h-4" />
                QR Code
              </button>
            </div>

            {/* Google Sign In Method */}
            {signinMethod === "google" && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                <Button
                  onClick={handleGoogleSignIn}
                  disabled={isLoading}
                  className={cn(
                    "w-full h-11 font-semibold flex items-center justify-center gap-2",
                    "bg-white text-black hover:bg-gray-100"
                  )}
                >
                  <Mail className="w-4 h-4" />
                  {isLoading ? "Signing in..." : "Sign in with Google"}
                </Button>

                <p className="text-center text-[10px] text-gray-500 mt-4">
                  We only accept @gitam.in and @student.gitam.edu email addresses
                </p>
              </motion.div>
            )}

            {/* QR Code Sign In Method */}
            {signinMethod === "qr" && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                <QRSignIn
                  onAuthSuccess={handleQRAuthSuccess}
                  onError={handleQRAuthError}
                />
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Step 2: Registration Number */}
        {step === "regdno" && (
          <motion.form
            key="regdno"
            onSubmit={handleSubmit(onRegdnoSubmit)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 mb-4">
              <p className="text-sm text-blue-200">
                Signed in as: <span className="font-semibold">{userEmail}</span>
              </p>
            </div>

            {/* Registration Number */}
            <div className="space-y-2">
              <Label htmlFor="regdno" className="text-gray-300 dark:text-gray-300 light:text-gray-700 text-sm">
                Registration Number
              </Label>
              <Input
                id="regdno"
                type="text"
                inputMode="numeric"
                placeholder="e.g., 2021012345"
                className={cn(
                  "bg-white/5 dark:bg-white/5 light:bg-gray-100 border-white/10 dark:border-white/10 light:border-gray-200 text-white dark:text-white light:text-gray-900 placeholder:text-gray-500 dark:placeholder:text-gray-500 light:placeholder:text-gray-400 h-11",
                  "focus:border-[#F7AD19] focus:ring-[#F7AD19]/20",
                  errors.regdno && "border-red-500"
                )}
                {...register("regdno")}
                disabled={isLoading}
              />
              {errors.regdno && (
                <p className="text-red-400 text-xs flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {errors.regdno.message}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isLoading}
              className={cn(
                "w-full h-11 font-semibold mt-2",
                "bg-blue-500 dark:bg-blue-500 light:bg-blue-600 hover:bg-blue-600 dark:hover:bg-blue-600 light:hover:bg-blue-700 text-white dark:text-white light:text-white",
                loginStatus === "success" && "bg-green-500 hover:bg-green-600"
              )}
            >
              <AnimatePresence mode="wait">
                {isLoading ? (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2"
                  >
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Completing...
                  </motion.div>
                ) : loginStatus === "success" ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Success!
                  </motion.div>
                ) : (
                  <motion.span key="default" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Continue
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>

            <button
              type="button"
              onClick={async () => {
                // Clear localStorage email when signing out
                localStorage.removeItem("user_email");
                await supabase.auth.signOut();
                setStep("google-signin");
                setUserEmail("");
                setSigninMethod("google");
              }}
              className="w-full text-sm text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-gray-300 dark:hover:text-gray-300 light:hover:text-gray-700 py-2"
            >
              Sign out
            </button>
          </motion.form>
        )}
      </div>
        </motion.div>
      )}
    </>
  );
}
