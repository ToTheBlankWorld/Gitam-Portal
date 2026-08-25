"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { Settings, Zap, Crown, ArrowRight } from "lucide-react";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import { cn } from "@/lib/utils";
import { createInsForgeClient } from "@/lib/insforge/client";

// localStorage throws in Safari private mode and when site data is blocked.
// A throw here used to read as "signed out" and start a redirect loop.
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
    /* storage unavailable - the session stays the source of truth */
  }
}

function ChoicePageSkeleton() {
  return (
    <div className="min-h-screen bg-background grid place-items-center px-4">
      <div className="ambient-glow" aria-hidden="true" />
      <div className="w-full max-w-xl glass p-8 space-y-8">
        <div className="text-center space-y-3">
          <SkeletonBox width={260} height={36} rounded="md" className="mx-auto" />
          <SkeletonBox width={200} height={16} rounded="sm" className="mx-auto" />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <SkeletonBox width="100%" height={140} rounded="lg" />
          <SkeletonBox width="100%" height={140} rounded="lg" />
        </div>
      </div>
    </div>
  );
}

export default function OwnerChoicePage() {
  const router = useRouter();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [userFullName, setUserFullName] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        let email = safeGet("userEmail");
        let fullName = safeGet("userFullName") || "Student";

        // The InsForge session - not localStorage - is the source of truth here.
        // Reading a missing "userEmail" as "signed out" bounced the user to "/",
        // which sent owners straight back to this page: an endless ping-pong.
        if (!email) {
          const insforge = createInsForgeClient();
          for (let attempt = 0; attempt < 4 && !email; attempt++) {
            const { data } = await insforge.auth.getCurrentSession();
            const session = data?.session;

            if (session?.user?.email) {
              email = session.user.email;
              fullName = session.user.profile?.name || fullName;
              safeSet("userEmail", email);
              safeSet("userFullName", fullName);
              if (session.user.profile?.avatar_url) {
                safeSet("userPhoto", session.user.profile.avatar_url);
              }
              break;
            }

            await new Promise((resolve) => setTimeout(resolve, 300));
          }
        }

        if (!email) {
          // Really signed out. Flag it so "/" renders the sign-in form instead
          // of redirecting back here.
          try {
            sessionStorage.setItem("skipChoiceRedirect", "1");
          } catch {
            /* ignore */
          }
          router.replace("/");
          return;
        }

        const retriedEmail = email;

        setUserEmail(retriedEmail);
        setUserFullName(fullName);

        const res = await fetch("/api/auth/check-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: retriedEmail }),
        });
        const data = await res.json();
        const role = data.role || "user";
        setUserRole(role);

        safeSet("userRole", role);
        if (data.fullName) {
          safeSet("userFullName", data.fullName);
          setUserFullName(data.fullName);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
        setUserRole("user");
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [router]);

  if (loading) return <ChoicePageSkeleton />;

  const isOwner = userRole === "owner";
  const displayName =
    userFullName && userFullName !== "Student" ? userFullName : userEmail.split("@")[0];

  return (
    <div className="min-h-screen bg-background grid place-items-center px-4 py-10">
      <div className="ambient-glow" aria-hidden="true" />

      <div className="absolute top-4 right-4 z-50">
        <AnimatedThemeToggler />
      </div>

      <div className="w-full max-w-xl page-enter">
        <div className="text-center mb-8">
          <p className="text-sm text-muted-foreground">Welcome back</p>
          <h1 className="text-4xl font-semibold tracking-tight mt-1">
            <span className="text-gradient">{displayName}</span>
          </h1>
          <p className="text-sm text-muted-foreground/70 mt-2">{userEmail}</p>
        </div>

        <div className={cn("grid gap-4", isOwner ? "sm:grid-cols-2" : "grid-cols-1")}>
          {isOwner && (
            <ChoiceCard
              onClick={() => router.push("/admin")}
              icon={Settings}
              badge={Crown}
              title="Admin Panel"
              description="Manage users, limits and settings"
              tone="violet"
              index={0}
            />
          )}

          <ChoiceCard
            onClick={() => {
              safeSet("ownerChosenGRepo", "true");
              // Belt and braces: if the write above was swallowed by blocked
              // storage, this still stops "/" from redirecting back here.
              try {
                sessionStorage.setItem("skipChoiceRedirect", "1");
              } catch {
                /* ignore */
              }
              router.push("/");
            }}
            icon={Zap}
            title="G-Student"
            description="Look up academic records"
            tone="blue"
            index={1}
          />
        </div>

        <p className="text-center text-xs text-muted-foreground/70 mt-6 max-w-md mx-auto">
          {isOwner
            ? "As an owner you can reach both the admin panel and the student lookup."
            : "Open G-Student to view academic records."}
        </p>
      </div>
    </div>
  );
}

function ChoiceCard({
  onClick,
  icon: Icon,
  badge: Badge,
  title,
  description,
  tone,
  index,
}: {
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  badge?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  tone: "violet" | "blue";
  index: number;
}) {
  const styles =
    tone === "violet"
      ? { glow: "bg-violet-500/25", plate: "bg-violet-500/10 ring-violet-500/25", fg: "text-violet-300" }
      : { glow: "bg-blue-500/25", plate: "bg-blue-500/10 ring-blue-500/25", fg: "text-blue-300" };

  return (
    <button
      onClick={onClick}
      className="glass-card rise-in group relative overflow-hidden p-6 text-left"
      style={{ "--stagger-index": index } as React.CSSProperties}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl opacity-60 transition-opacity duration-300 group-hover:opacity-100",
          styles.glow
        )}
      />

      {Badge && (
        <Badge className="absolute top-4 right-4 w-4 h-4 text-amber-300" />
      )}

      <div className={cn("relative grid place-items-center h-11 w-11 rounded-2xl ring-1 mb-4", styles.plate)}>
        <Icon className={cn("w-5 h-5", styles.fg)} />
      </div>

      <p className="relative font-semibold tracking-tight">{title}</p>
      <p className="relative text-sm text-muted-foreground mt-1">{description}</p>

      <span className="relative mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
        Continue
        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}
