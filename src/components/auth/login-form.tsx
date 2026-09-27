"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, AlertCircle, CheckCircle2, Clock, ClipboardPaste, Mail, MailCheck, ShieldCheck, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAlertSettings } from "@/hooks/use-alert-settings";
import { ConnectionAlert } from "@/components/ui/connection-alert";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { createInsForgeClient } from "@/lib/insforge/client";
import { clearServerAuthSession, fetchServerAuthUser } from "@/lib/auth-session";
import { LayoutTextFlip } from "@/components/ui/layout-text-flip";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

// localStorage/sessionStorage throw in Safari private mode and whenever site
// data is blocked. Treating a throw as "no session" is what let the sign-in
// page and /choice-page redirect at each other forever.
function safeGet(key: string): string {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable - the server session stays the source of truth */
  }
}

function safeRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

// Set by /choice-page (or a failed step) when it sends the user back here.
// While it is set, this page must render the form instead of redirecting.
function consumeChoiceRedirectGuard(): boolean {
  try {
    const flagged = sessionStorage.getItem("skipChoiceRedirect") === "1";
    if (flagged) sessionStorage.removeItem("skipChoiceRedirect");
    return flagged;
  } catch {
    return false;
  }
}

/**
 * Role lookup goes through the server route, which uses the service key.
 * Querying the users table straight from the browser only worked while the SDK
 * still had an in-memory token; on a deployed origin it silently returned
 * nothing and every owner was demoted to a plain user.
 */
async function fetchUserRole(email: string): Promise<string> {
  try {
    const response = await fetch("/api/auth/check-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ email }),
    });

    if (!response.ok) return "user";

    const data = await response.json();
    return data?.role || "user";
  } catch (error) {
    console.error("[LoginForm] Role lookup failed:", error);
    return "user";
  }
}

// Client-side mirrors of the server's domain gate (src/lib/auth/otp.ts).
// UX only - the server re-validates everything.
const GITAM_DOMAINS = ["gitam.in", "student.gitam.edu"];

const emailSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .refine(
      (value) => GITAM_DOMAINS.includes(value.trim().toLowerCase().split("@")[1] || ""),
      { message: "Only Gitam email addresses can receive a login code" }
    ),
});

type EmailFormData = z.infer<typeof emailSchema>;

const regnoSchema = z.object({
  regdno: z
    .string()
    .min(1, "Registration number is required")
    .regex(/^[a-zA-Z0-9]+$/, "Enter a valid registration number"),
});

type RegnoFormData = z.infer<typeof regnoSchema>;

type LoginStep = "email" | "otp" | "regdno";

export function LoginForm() {
  const [step, setStep] = useState<LoginStep>("email");
  const [isLoading, setIsLoading] = useState(false);
  const [loginStatus, setLoginStatus] = useState<"idle" | "success" | "error">("idle");
  const [userEmail, setUserEmail] = useState<string>("");
  const [userFullName, setUserFullName] = useState<string>("");
  const [otpValue, setOtpValue] = useState<string>("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);
  const [authCheckComplete, setAuthCheckComplete] = useState(false);
  // Synchronous double-submit lock plus a response-sequence guard: a late or
  // duplicate verify response must never overwrite the state of a newer one.
  const verifyingRef = useRef(false);
  const verifySeqRef = useRef(0);
  const [shouldRender, setShouldRender] = useState(true);
  const [serverCheckComplete, setServerCheckComplete] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { alert } = useAlertSettings();

  // The submit button's colour is driven by classNames on loginStatus. It used
  // to be written here as an inline style inside a setTimeout, which beat any
  // class-based hover state and made the button impossible to restyle.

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

  // Resend countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setInterval(() => {
      setResendIn((seconds) => (seconds <= 1 ? 0 : seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendIn]);

  // Resume an existing verified identity (page refresh mid-login, or a user
  // who verified their OTP earlier and came back). The identity cookie is
  // minted by /api/auth/verify-otp and read through the server route.
  useEffect(() => {
    const checkAuthAndRedirect = async () => {
      try {
        // A 24-hour session expiry lands here as ?session=expired (set by the
        // dashboard layout's server-side validation). Show a friendly notice
        // on the email step - no OTP is ever requested automatically.
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get("session") === "expired") {
          setSessionExpiredNotice(true);
          urlParams.delete("session");
          const qs = urlParams.toString();
          window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
        }

        const authUser = await fetchServerAuthUser();

        if (!authUser) {
          setShouldRender(true);
          return;
        }

        const email = authUser.email.toLowerCase();
        // The identity cookie only ever carries a verified Gitam address, so
        // this is a sanity check rather than the security gate.
        if (!GITAM_DOMAINS.some((domain) => email.endsWith(`@${domain}`))) {
          console.log("[LoginForm] Invalid email domain in existing session");
          await clearServerAuthSession();
          setShouldRender(true);
          return;
        }

        // Did /choice-page just bounce us back here? If so, do not send the
        // user straight back - that is the loop.
        const cameBackFromChoice = consumeChoiceRedirectGuard();

        // FIRST: Check if user chose G-Repo from choice page (highest priority)
        if (safeGet("ownerChosenGRepo") === "true") {
          setUserEmail(authUser.email);
          setUserFullName(authUser.fullName || "");
          safeSet("userEmail", authUser.email);
          if (authUser.fullName) safeSet("userFullName", authUser.fullName);
          setStep("regdno");
          setShouldRender(true);
          return;
        }

        const userRole = await fetchUserRole(authUser.email);
        safeSet("userRole", userRole);

        if (userRole === "owner" && !cameBackFromChoice) {
          setUserEmail(authUser.email);
          setUserFullName(authUser.fullName || "");
          safeSet("userEmail", authUser.email);
          if (authUser.fullName) safeSet("userFullName", authUser.fullName);
          setShouldRender(false);
          router.replace("/choice-page");
          return;
        }

        setUserEmail(authUser.email);
        setUserFullName(authUser.fullName || "");
        safeSet("userEmail", authUser.email);
        if (authUser.fullName) safeSet("userFullName", authUser.fullName);
        setStep("regdno");
        setShouldRender(true);
      } catch (error) {
        console.error("[LoginForm] Error in auth check:", error);
        setShouldRender(true);
      }
    };

    // Complete regardless of outcome: every exit path either renders the
    // correct step or the email form. Until this resolves, the card shows a
    // loading state - never the email step - so an authenticated student who
    // lands back on "/" (e.g. via the protected page's Home button) cannot
    // mistake the pre-check render for being signed out.
    checkAuthAndRedirect().finally(() => setAuthCheckComplete(true));
  }, [router]);

  // Separate form instances: each step carries its own schema, and a single
  // useForm can only bind one resolver.
  const {
    register: registerEmail,
    handleSubmit: handleSubmitEmail,
    formState: { errors: emailFormErrors },
  } = useForm<EmailFormData>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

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

  const requestOtp = useCallback(
    async (email: string): Promise<boolean> => {
      const response = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 429) {
        setResendIn(data?.retryAfterSeconds || RESEND_COOLDOWN_SECONDS);
        setEmailError(data?.error || "Too many requests. Please wait a moment.");
        return false;
      }

      if (!response.ok) {
        setEmailError(data?.error || "Could not send the code. Please try again.");
        return false;
      }

      setResendIn(data?.resendCooldownSeconds || RESEND_COOLDOWN_SECONDS);
      setEmailError(null);
      return true;
    },
    []
  );

  const onEmailSubmit = async (data: EmailFormData) => {
    setIsLoading(true);
    setLoginStatus("idle");
    setEmailError(null);

    try {
      const email = data.email.trim().toLowerCase();
      const sent = await requestOtp(email);

      if (!sent) {
        setLoginStatus("error");
        return;
      }

      setUserEmail(email);
      setOtpValue("");
      setOtpError(null);
      setStep("otp");
      toast({
        title: "Code sent 📬",
        description: `A 6-digit code was sent to ${email}`,
        variant: "success",
      });
    } catch (error) {
      console.error("[LoginForm] OTP request failed:", error);
      setLoginStatus("error");
      setEmailError("Could not send the code. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const onOtpSubmit = async () => {
    // Airtight double-submit lock: state updates are async, so a second
    // click/Enter in the same beat would slip past the isLoading check.
    if (verifyingRef.current) return;
    if (otpValue.length !== OTP_LENGTH || !userEmail) return;

    verifyingRef.current = true;
    const seq = ++verifySeqRef.current;
    setIsLoading(true);
    setLoginStatus("idle");
    setOtpError(null);

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: userEmail, otp: otpValue }),
      });

      // A newer verification attempt superseded this one - drop this response
      // entirely instead of overwriting the newer attempt's state.
      if (seq !== verifySeqRef.current) return;

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.success) {
        setOtpError(data?.error || "Invalid or expired verification code.");
        setOtpValue("");
        setLoginStatus("error");
        return;
      }

      if (data.is_banned ?? data.isBanned) {
        toast({
          title: "⛔ Account Banned",
          description: "Your account has been banned by the owner. Contact support for more information.",
          variant: "destructive",
        });
        setLoginStatus("error");
        return;
      }

      // Store user metadata for the rest of the app (sidebar, choice-page).
      safeSet("userEmail", userEmail);
      safeSet("user_email", userEmail);
      const fullName = data?.user?.fullName || userFullName;
      if (fullName) {
        setUserFullName(fullName);
        safeSet("userFullName", fullName);
      }
      if (data.role) safeSet("userRole", data.role);

      setLoginStatus("success");

      // The identity cookie is already in the jar once this response arrived,
      // so navigate immediately - a deferred navigation leaves a window where
      // the re-enabled button can fire a second (now invalid) verification
      // and flip the success state back into an error.
      if (data.role === "owner") {
        router.replace("/choice-page");
        return;
      }

      setStep("regdno");
    } catch (error) {
      if (seq !== verifySeqRef.current) return;
      console.error("[LoginForm] OTP verification failed:", error);
      setOtpError("Could not verify the code. Please try again.");
      setLoginStatus("error");
    } finally {
      verifyingRef.current = false;
      if (seq === verifySeqRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleResend = async () => {
    if (resendIn > 0 || isLoading || !userEmail) return;
    setIsLoading(true);
    try {
      const sent = await requestOtp(userEmail);
      if (sent) {
        setOtpValue("");
        setOtpError(null);
        toast({
          title: "New code sent 📬",
          description: `A fresh 6-digit code was sent to ${userEmail}`,
          variant: "success",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangeEmail = async () => {
    await clearServerAuthSession();
    setStep("email");
    setUserEmail("");
    setOtpValue("");
    setOtpError(null);
    setEmailError(null);
    setResendIn(0);
  };

  // Click-to-fill counterpart to copying the code from the email. Email
  // clients strip all JavaScript, so copying can only happen on the student's
  // device - this reads the clipboard here, where the web app actually can.
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const digits = (text.match(/\d/g) ?? []).slice(0, OTP_LENGTH).join("");
      if (!digits) {
        setOtpError("No code found on your clipboard — copy it from the email first.");
        return;
      }
      setOtpValue(digits);
      setOtpError(null);
    } catch {
      setOtpError("Clipboard access was blocked — long-press the field above and paste instead.");
    }
  };

  const onRegdnoSubmit = async (data: RegnoFormData) => {
    if (!userEmail) {
      // No verified identity behind this step - send the user through OTP
      // verification first.
      setStep("email");
      return;
    }

    setIsLoading(true);
    setLoginStatus("idle");

    try {
      console.log("[LoginForm] Submitting registration number:", data.regdno);

      // CHECK IF REGISTRATION IS PROTECTED (but allow if user's email matches owner_email)
      console.log("[LoginForm] Checking if registration is protected...");
      try {
        const insforge = createInsForgeClient();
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
          } else if (safeGet("userRole") === "owner") {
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

      console.log("[LoginForm] Completing login via API callback...");
      const response = await fetch("/api/auth/callback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          regdno: data.regdno,
          email: userEmail,
          fullName: userFullName || safeGet("userFullName"),
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error("[LoginForm] API error:", result);
        if (response.status === 401 || response.status === 403) {
          // The verified identity expired or mismatched - restart the flow.
          toast({
            title: "Session expired",
            description: "Please verify your email again.",
            variant: "destructive",
          });
          setStep("email");
          return;
        }
        throw new Error(result.error || "Failed to complete login");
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
        safeSet("userRole", result.role);
        console.log("[LoginForm] Stored user role:", result.role);
      }

      console.log("[LoginForm] Login successful!");
      setLoginStatus("success");

      toast({
        title: "Welcome! 👋",
        description: `Logged in as ${userEmail}`,
        variant: "success",
      });

      setTimeout(() => {
        // Check if owner is in G-Repo mode
        const ownerChosenGRepo = safeGet("ownerChosenGRepo");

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
        title: "Login failed",
        description:
          error instanceof Error ? error.message : "Failed to complete login",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const submitButtonClasses = cn(
    "w-full h-11 font-semibold mt-2 text-foreground rounded-xl !shadow-none transition-colors",
    loginStatus === "success"
      ? "!bg-emerald-500 hover:!bg-emerald-600"
      : loginStatus === "error"
      ? "!bg-red-500 hover:!bg-red-600"
      : "!bg-blue-600 hover:!bg-blue-500"
  );

  const stepSubtitle =
    step === "email"
      ? "Sign in with your Gitam email"
      : step === "otp"
      ? `Enter the 6-digit code sent to ${userEmail}`
      : "Enter your registration number";

  return (
    <>
      {!shouldRender ? (
        // Show loading screen while redirecting
        <motion.div
          className="w-full max-w-sm mx-auto px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="glass p-8 flex flex-col items-center justify-center gap-4 min-h-[300px]">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary/25 border-t-primary"></div>
            <p className="text-muted-foreground text-center">Redirecting...</p>
          </div>
        </motion.div>
      ) : !serverCheckComplete || !authCheckComplete ? (
        // Show loading screen while checking server status
        <motion.div
          className="w-full max-w-sm mx-auto px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="glass p-8 flex flex-col items-center justify-center gap-4 min-h-[300px]">
            <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary/25 border-t-primary"></div>
            <p className="text-muted-foreground text-center">Loading...</p>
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

      <div className="glass beam-border p-6 sm:p-8">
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
          <p className="text-muted-foreground text-sm mt-3">{stepSubtitle}</p>
        </div>

        {/* Step 1: Email */}
        {step === "email" && (
          <motion.form
            key="email"
            onSubmit={handleSubmitEmail(onEmailSubmit)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            {/* Session expiry notice - informational, never an error and never
                an automatic OTP request */}
            {sessionExpiredNotice && (
              <div className="rounded-xl bg-foreground/[0.04] ring-1 ring-border/50 p-3.5">
                <div className="flex gap-2.5">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-muted-foreground" aria-hidden="true" />
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <p className="font-medium text-foreground/80">Your session has expired.</p>
                    <p className="mt-1">
                      Please verify your Gitam email again to continue — your account is exactly as you left it.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-muted-foreground text-sm">
                Gitam Email
              </Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="student@gitam.in"
                className={cn(
                  "h-11 bg-foreground/[0.05] border-border/60 text-foreground placeholder:text-muted-foreground/60",
                  // Was #F7AD19 - an orange focus ring left over from the pre-blue palette.
                  "focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors",
                  (emailFormErrors.email || emailError) &&
                    "border-red-500 focus:border-red-500 focus:ring-red-500/25"
                )}
                {...registerEmail("email")}
                disabled={isLoading}
              />
              {(emailFormErrors.email || emailError) && (
                <p className="text-red-400 text-xs flex items-center gap-1" role="alert">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  {emailFormErrors.email?.message || emailError}
                </p>
              )}
            </div>

            {/* Send OTP Button */}
            <Button
              type="submit"
              disabled={isLoading}
              variant="ghost"
              className={submitButtonClasses}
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
                    Sending...
                  </motion.div>
                ) : loginStatus === "success" ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Sent!
                  </motion.div>
                ) : (
                  <motion.span key="default" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    Send OTP
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>

            <p className="text-center text-[10px] text-muted-foreground/70 mt-4">
              We only accept @gitam.in and @student.gitam.edu email addresses
            </p>
          </motion.form>
        )}

        {/* Step 2: OTP */}
        {step === "otp" && (
          <motion.div
            key="otp"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            {/* OTP */}
            <div className="space-y-2">
              <Label htmlFor="otp" className="text-muted-foreground text-sm">
                Verification Code
              </Label>
              <Input
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="••••••"
                maxLength={OTP_LENGTH}
                autoFocus
                value={otpValue}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
                  setOtpValue(digits);
                  if (otpError) setOtpError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && otpValue.length === OTP_LENGTH && !isLoading) {
                    event.preventDefault();
                    onOtpSubmit();
                  }
                }}
                className={cn(
                  "h-14 bg-foreground/[0.05] border-border/60 text-foreground text-center text-xl tracking-[0.5em] placeholder:text-muted-foreground/40",
                  "focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors",
                  otpError && "border-red-500 focus:border-red-500 focus:ring-red-500/25"
                )}
                disabled={isLoading}
              />
              {otpError && (
                <p className="text-red-400 text-xs flex items-center gap-1" role="alert">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  {otpError}
                </p>
              )}
              <p className="text-muted-foreground/70 text-xs">
                The code expires in 5 minutes.
              </p>
            </div>

            {/* One-click fill from the clipboard */}
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePaste}
                disabled={isLoading}
                className="rounded-lg text-muted-foreground"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Paste code
              </Button>
            </div>

            {/* Verify OTP Button */}
            <Button
              type="button"
              onClick={onOtpSubmit}
              disabled={isLoading || otpValue.length !== OTP_LENGTH}
              variant="ghost"
              className={submitButtonClasses}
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
                    Verifying...
                  </motion.div>
                ) : loginStatus === "success" ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Verified!
                  </motion.div>
                ) : (
                  <motion.span key="default" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    Verify OTP
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>

            {/* OTP delivery help - informational, never an error state */}
            <div className="rounded-xl bg-foreground/[0.04] ring-1 ring-border/50 p-3.5">
              <div className="flex gap-2.5">
                <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-muted-foreground" aria-hidden="true" />
                <div className="text-xs text-muted-foreground leading-relaxed min-w-0">
                  <p className="font-medium text-foreground/80">Didn&rsquo;t receive your Gitam-Repo code?</p>
                  <p className="mt-1">
                    Check your Spam or Junk folder — email delivery can sometimes take a few moments.
                  </p>
                  <p className="mt-1">
                    Make sure you&rsquo;re checking{" "}
                    <span className="font-medium text-foreground/80 break-all">{userEmail}</span>.
                  </p>
                </div>
              </div>
            </div>

            {/* Resend + Change email */}
            <div className="flex items-center justify-center gap-4 text-sm pt-1">
              {resendIn > 0 ? (
                <span className="text-muted-foreground/70 flex items-center gap-1.5" aria-live="polite">
                  <Timer className="w-3.5 h-3.5" />
                  Resend code in {resendIn}s
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isLoading}
                  className="text-primary hover:underline disabled:opacity-50"
                >
                  Resend code
                </button>
              )}
              <span className="text-border">|</span>
              <button
                type="button"
                onClick={handleChangeEmail}
                disabled={isLoading}
                className="text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                Change email
              </button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Registration Number */}
        {step === "regdno" && (
          <motion.form
            key="regdno"
            onSubmit={handleSubmit(onRegdnoSubmit)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            <div className="rounded-xl bg-primary/10 ring-1 ring-primary/20 p-3 mb-4">
              <p className="text-sm text-primary/90">
                Signed in as: <span className="font-semibold">{userEmail}</span>
              </p>
            </div>

            {/* Registration Number */}
            <div className="space-y-2">
              <Label htmlFor="regdno" className="text-muted-foreground text-sm">
                Registration Number
              </Label>
              <Input
                id="regdno"
                type="text"
                inputMode="numeric"
                placeholder="e.g., 2021012345"
                className={cn(
                  "h-11 bg-foreground/[0.05] border-border/60 text-foreground placeholder:text-muted-foreground/60",
                  // Was #F7AD19 - an orange focus ring left over from the pre-blue palette.
                  "focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors",
                  errors.regdno && "border-red-500 focus:border-red-500 focus:ring-red-500/25"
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
            {/* Hover states are plain classes; they were previously set by writing
                style.backgroundColor from onMouseEnter/onMouseLeave handlers. */}
            <Button
              type="submit"
              disabled={isLoading}
              variant="ghost"
              className={submitButtonClasses}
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
                safeRemove("user_email");
                safeRemove("userEmail");
                await clearServerAuthSession();
                setStep("email");
                setUserEmail("");
                setUserFullName("");
              }}
              className="w-full text-sm text-muted-foreground hover:text-foreground/80 dark:hover:text-foreground/80 light:hover:text-gray-700 py-2"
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
