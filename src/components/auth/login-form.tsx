"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, AlertCircle, CheckCircle2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAlertSettings } from "@/hooks/use-alert-settings";
import { ConnectionAlert } from "@/components/ui/connection-alert";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { createInsForgeClient } from "@/lib/insforge/client";
import { LayoutTextFlip } from "@/components/ui/layout-text-flip";

const regnoSchema = z.object({
  regdno: z
    .string()
    .min(1, "Registration number is required")
    .regex(/^[a-zA-Z0-9]+$/, "Enter a valid registration number"),
});

type RegnoFormData = z.infer<typeof regnoSchema>;

export function LoginForm() {
  const [step, setStep] = useState<"google-signin" | "regdno">("google-signin");
  const [isLoading, setIsLoading] = useState(false);
  const [loginStatus, setLoginStatus] = useState<"idle" | "success" | "error">("idle");
  const [userEmail, setUserEmail] = useState<string>("");
  const [shouldRender, setShouldRender] = useState(true);
  const [serverCheckComplete, setServerCheckComplete] = useState(false); // Track server check status
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { toast } = useToast();
  const { alert } = useAlertSettings();

  // Update button color when loginStatus changes
  useEffect(() => {
    if (submitButtonRef.current) {
      const button = submitButtonRef.current;
      // Use a small delay to ensure styles apply after component renders
      setTimeout(() => {
        if (loginStatus === "success") {
          button.style.backgroundColor = "#22c55e";
          button.style.borderColor = "#22c55e";
        } else if (loginStatus === "error") {
          button.style.backgroundColor = "#ef4444";
          button.style.borderColor = "#ef4444";
        } else {
          button.style.backgroundColor = "#2563eb";
          button.style.borderColor = "#2563eb";
        }
      }, 0);
    }
  }, [loginStatus]);

  // FIRST: Check server status immediately before showing any login UI
  useEffect(() => {
    const checkServerStatus = async () => {
      console.log("[LoginForm] Checking server status before auth...");
      try {
        const healthResponse = await fetch("/api/health");
        const healthData = await healthResponse.json();
        
        if (!healthData.enabled) {
          console.log("[LoginForm] Server is offline, redirecting to maintenance page");
          setShouldRender(false);
          router.push("/server-off");
          return;
        }
      } catch (error) {
        console.error("[LoginForm] Error checking server status:", error);
        // Continue on error - server might be down but we'll let other checks handle it
      } finally {
        // Mark server check as complete regardless of result
        setServerCheckComplete(true);
      }
    };

    checkServerStatus();
  }, [router]);

  // Single consolidated auth check - handles all scenarios
  useEffect(() => {
    const checkAuthAndRedirect = async () => {
      try {
        console.log("[LoginForm] Starting auth check...");
        const insforge = createInsForgeClient();
        
        // On iOS Safari, session may need extra time to be available
        // Retry a few times with short delays
        let session = null;
        let attempts = 0;
        const maxAttempts = 3;
        
        while (attempts < maxAttempts && !session) {
          const { data } = await insforge.auth.getCurrentSession();
          session = data?.session;
          
          if (!session && attempts < maxAttempts - 1) {
            console.log(`[LoginForm] Session check attempt ${attempts + 1}/${maxAttempts}, waiting...`);
            await new Promise(resolve => setTimeout(resolve, 300));
          }
          attempts++;
        }

        if (session?.user?.email) {
          const email = session.user.email;
          console.log("[LoginForm] Session exists:", email);
          
          // Validate email domain
          const isValidDomain = email.endsWith("@gitam.in") || email.endsWith("@student.gitam.edu");
          if (!isValidDomain) {
            console.log("[LoginForm] Invalid email domain");
            toast({
              title: "Invalid email domain",
              description: "Please sign in with your @gitam.in or @student.gitam.edu email address",
              variant: "destructive",
            });
            await insforge.auth.signOut();
            setShouldRender(true);
            return;
          }
          
          // FIRST: Check if user chose G-Repo from choice page (highest priority)
          const ownerChosenGRepo = localStorage.getItem("ownerChosenGRepo");
          if (ownerChosenGRepo === "true") {
            console.log("[LoginForm] User chose G-Repo mode, showing regdno form...");
            setUserEmail(email);
            // Store user data
            localStorage.setItem("userEmail", email);
            if (session.user.profile?.avatar_url) {
              localStorage.setItem("userPhoto", session.user.profile.avatar_url);
            }
            if (session.user.profile?.name) {
              localStorage.setItem("userFullName", session.user.profile.name);
            }
            setStep("regdno");
            setShouldRender(true);
            return;
          }

          // Check user role from database
          let userRole = "user";
          try {
            const { data: userData } = await insforge.database
              .from("users")
              .select("role")
              .eq("email", email)
              .single();
            
            if (userData?.role) {
              userRole = userData.role;
              localStorage.setItem("userRole", userRole);
              console.log("[LoginForm] User role from DB:", userRole);
            }
          } catch (err) {
            console.error("[LoginForm] Error checking user role:", err);
          }

          // If owner (and didn't choose G-Repo), redirect to choice page
          if (userRole === "owner") {
            console.log("[LoginForm] Owner detected, redirecting to choice page...");
            setUserEmail(email);
            localStorage.setItem("userEmail", email);
            if (session.user.profile?.avatar_url) {
              localStorage.setItem("userPhoto", session.user.profile.avatar_url);
            }
            if (session.user.profile?.name) {
              localStorage.setItem("userFullName", session.user.profile.name);
            }
            setShouldRender(false);
            router.push("/choice-page");
            return;
          }

          // Show registration number form (server status already checked above)
          console.log("[LoginForm] Showing regdno form for:", email);
          setUserEmail(email);
          localStorage.setItem("userEmail", email);
          if (session.user.profile?.avatar_url) {
            localStorage.setItem("userPhoto", session.user.profile.avatar_url);
          }
          if (session.user.profile?.name) {
            localStorage.setItem("userFullName", session.user.profile.name);
          }
          setStep("regdno");
          setShouldRender(true);
        } else {
          console.log("[LoginForm] No session found, showing Google sign-in");
          setShouldRender(true);
        }
      } catch (error) {
        console.error("[LoginForm] Error in auth check:", error);
        setShouldRender(true);
      }
    };

    checkAuthAndRedirect();
  }, [router, toast]);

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
      console.log("[LoginForm] Starting OAuth with account picker...");
      const insforge = createInsForgeClient();
      const { data, error } = await insforge.auth.signInWithOAuth({
        provider: "google",
        redirectTo: `${window.location.origin}/auth/callback`,
        skipBrowserRedirect: true,
      });

      if (error) {
        throw new Error(error.message);
      }

      // Get the OAuth URL and add prompt parameter
      if (data?.url) {
        const url = new URL(data.url);
        url.searchParams.set("prompt", "select_account");
        console.log("[LoginForm] Redirecting to Google OAuth with account picker...");
        window.location.href = url.toString();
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

  const onRegdnoSubmit = async (data: RegnoFormData) => {
    setIsLoading(true);
    setLoginStatus("idle");

    try {
      console.log("[LoginForm] Submitting registration number:", data.regdno);
      
      const insforge = createInsForgeClient();
      const {
        data: { session },
      } = await insforge.auth.getCurrentSession();

      if (!session?.user) {
        throw new Error("Not authenticated");
      }

      console.log("[LoginForm] Session user:", session.user.email);

      // CHECK IF USER IS OWNER first
      let userRole = "user";
      try {
        const { data: userData } = await insforge.database
          .from("users")
          .select("role")
          .eq("email", session.user.email)
          .single();
        
        if (userData?.role) {
          userRole = userData.role;
          console.log("[LoginForm] User role:", userRole);
        }
      } catch (err) {
        console.error("[LoginForm] Error checking user role:", err);
      }

      // CHECK IF REGISTRATION IS PROTECTED (but allow if owner OR if user's email matches owner_email)
      console.log("[LoginForm] Checking if registration is protected...");
      try {
        const { data: protectionData, error: protectionError } = await insforge.database
          .from("protection_list")
          .select("protection_message, owner_email")
          .eq("registration_number", data.regdno)
          .single();

        if (protectionData && !protectionError) {
          // Registration is protected
          console.log("[LoginForm] Registration is protected!");
          
          // Check if the signed-in user is the owner of this protected data (by email match)
          const isOwnerOfData = protectionData.owner_email && userEmail && 
            protectionData.owner_email.toLowerCase() === userEmail.toLowerCase();
          
          if (isOwnerOfData) {
            console.log("[LoginForm] User email matches owner_email - allowing access to own protected data");
            // Owner of the data can see their own info - continue with normal login
          } else if (userRole === "owner") {
            // Site owner can always access
            console.log("[LoginForm] Site owner detected - bypassing protection check");
            // Continue with normal login flow
          } else {
            // Not site owner and not the data owner, redirect to protected page with message
            console.log("[LoginForm] Non-owner trying to access protected registration. Redirecting...");
            const encodedMessage = encodeURIComponent(protectionData.protection_message);
            setShouldRender(false);
            router.push(`/protected-registration?message=${encodedMessage}`);
            return; // Don't proceed with login
          }
        }
      } catch (err) {
        console.error("[LoginForm] Error checking protection list:", err);
        // Continue if protection check fails
      }

      // Store registration number in database (InsForge doesn't have updateUser metadata)
      // This will be stored via the API callback instead
      console.log("[LoginForm] User metadata will be updated via API");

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
        variant: "success",
      });

      setTimeout(() => {
        console.log("[LoginForm] User role:", result.role);
        
        // Check if owner is in G-Repo mode
        const ownerChosenGRepo = localStorage.getItem("ownerChosenGRepo");
        
        // If user is owner and NOT in G-Repo mode, redirect to choice page
        if (result.role === "owner" && ownerChosenGRepo !== "true") {
          console.log("[LoginForm] Owner detected, redirecting to owner choice...");
          router.push("/choice-page");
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
          <div className="bg-card rounded-2xl p-8 shadow-lg border border-border/40 flex flex-col items-center justify-center gap-4 min-h-[300px]">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gitamrepo-blue"></div>
            <p className="text-gray-300 dark:text-gray-300 light:text-gray-700 text-center">Redirecting...</p>
          </div>
        </motion.div>
      ) : !serverCheckComplete ? (
        // Show loading screen while checking server status
        <motion.div
          className="w-full max-w-sm mx-auto px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="bg-card rounded-2xl p-8 shadow-lg border border-border/40 flex flex-col items-center justify-center gap-4 min-h-[300px]">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gitamrepo-blue"></div>
            <p className="text-gray-300 dark:text-gray-300 light:text-gray-700 text-center">Loading...</p>
          </div>
        </motion.div>
      ) : (
        <motion.div
          className="w-full max-w-sm mx-auto px-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Connection Alert */}
          <ConnectionAlert 
            message={alert.message} 
            isVisible={alert.enabled}
            type={alert.type}
          />

      <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-lg border border-border/40">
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
              ref={submitButtonRef}
              type="submit"
              disabled={isLoading}
              variant="ghost"
              className={cn(
                "w-full h-11 font-semibold mt-2 text-white rounded-lg !shadow-none !hover:shadow-none",
                loginStatus === "success" ? "!bg-green-500" : "!bg-blue-600"
              )}
              onMouseEnter={(e) => {
                const target = e.currentTarget as HTMLButtonElement;
                if (loginStatus === "success") {
                  target.style.backgroundColor = "#16a34a";
                } else {
                  target.style.backgroundColor = "#1d4ed8";
                }
              }}
              onMouseLeave={(e) => {
                const target = e.currentTarget as HTMLButtonElement;
                if (loginStatus === "success") {
                  target.style.backgroundColor = "#22c55e";
                } else {
                  target.style.backgroundColor = "#2563eb";
                }
              }}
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
                localStorage.removeItem("user_email");
                const insforge = createInsForgeClient();
                await insforge.auth.signOut();
                setStep("google-signin");
                setUserEmail("");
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
