"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { Settings, Zap, Crown } from "lucide-react";
import { SkeletonBox, SkeletonAvatar } from "@/components/ui/skeleton-loader";

function ChoicePageSkeleton() {
  return (
    <div className="min-h-screen bg-black dark:bg-black light:bg-white flex items-center justify-center px-4">
      <div className="w-full max-w-lg">
        <div className="rounded-xl border border-white/10 dark:border-white/10 light:border-gray-300 bg-gitamrepo-dark-light dark:bg-gitamrepo-dark-light light:bg-gray-100 p-8 space-y-8">
          {/* Header skeleton */}
          <div className="text-center space-y-3">
            <SkeletonBox width={250} height={36} rounded="md" className="mx-auto" />
            <SkeletonBox width={200} height={16} rounded="sm" className="mx-auto" />
            <SkeletonBox width={180} height={14} rounded="sm" className="mx-auto mt-4" />
          </div>

          {/* Cards skeleton */}
          <div className="grid grid-cols-2 gap-4">
            <div className="h-32 rounded-lg bg-white/5 p-6 flex flex-col items-center justify-center gap-3">
              <SkeletonBox width={32} height={32} rounded="md" />
              <SkeletonBox width={80} height={16} rounded="sm" />
              <SkeletonBox width={100} height={12} rounded="sm" />
            </div>
            <div className="h-32 rounded-lg bg-white/5 p-6 flex flex-col items-center justify-center gap-3">
              <SkeletonBox width={32} height={32} rounded="md" />
              <SkeletonBox width={70} height={16} rounded="sm" />
              <SkeletonBox width={90} height={12} rounded="sm" />
            </div>
          </div>

          {/* Description skeleton */}
          <div className="p-4 bg-white/5 rounded-lg">
            <SkeletonBox width="100%" height={14} rounded="sm" className="mb-2" />
            <SkeletonBox width="80%" height={14} rounded="sm" />
          </div>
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
        const email = localStorage.getItem("userEmail") || "";
        const fullName = localStorage.getItem("userFullName") || "Student";
        
        // On iOS, email might take time to sync from localStorage
        // Retry up to 5 times if email is empty
        let retriedEmail = email;
        let attempts = 0;
        
        while (!retriedEmail && attempts < 5) {
          await new Promise(resolve => setTimeout(resolve, 200));
          retriedEmail = localStorage.getItem("userEmail") || "";
          attempts++;
          console.log(`[ChoicePage] Email retry attempt ${attempts}:`, retriedEmail);
        }

        if (!retriedEmail) {
          console.log("[ChoicePage] No email found after retries, redirecting to login");
          router.push("/");
          return;
        }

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
        
        // Update localStorage with fetched data
        localStorage.setItem("userRole", role);
        if (data.fullName) {
          localStorage.setItem("userFullName", data.fullName);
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

  const handleAdminPanel = () => {
    router.push("/admin");
  };

  const handleGStudent = () => {
    localStorage.setItem("ownerChosenGRepo", "true");
    router.push("/");
  };

  if (loading) {
    return <ChoicePageSkeleton />;
  }

  const displayName = userFullName && userFullName !== "Student" 
    ? userFullName 
    : userEmail.split("@")[0];

  return (
    <div className="min-h-screen bg-black dark:bg-black light:bg-white flex items-center justify-center px-4">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4 z-50">
        <AnimatedThemeToggler />
      </div>

      <div className="w-full max-w-lg">
        <div className="rounded-xl border border-white/10 dark:border-white/10 light:border-gray-300 bg-gitamrepo-dark-light dark:bg-gitamrepo-dark-light light:bg-gray-100 p-8 space-y-8">
          {/* Header */}
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold text-white dark:text-white light:text-gray-900">
              Welcome, {displayName}!
            </h1>
            <p className="text-gray-400 dark:text-gray-400 light:text-gray-600">
              {userEmail}
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600 pt-2">
              Choose where you want to go
            </p>
          </div>

          {/* Choice Cards */}
          <div className={`grid gap-4 ${userRole === "owner" ? "grid-cols-2" : "grid-cols-1"}  `}>
            {/* Admin Panel Card - Only for Owner */}
            {userRole === "owner" && (
              <Button
                onClick={handleAdminPanel}
                className="h-auto p-6 bg-gradient-to-br from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 flex flex-col items-center justify-center gap-3 rounded-lg border border-purple-500/30 relative"
              >
                <div className="absolute top-2 right-2">
                  <Crown className="w-4 h-4 text-yellow-300" />
                </div>
                <Settings className="w-8 h-8" />
                <span className="text-base font-semibold text-white dark:text-white light:text-white">Admin Panel</span>
                <span className="text-xs text-purple-200">Manage users & settings</span>
              </Button>
            )}

            {/* G-Student Card */}
            <Button
              onClick={handleGStudent}
              className={`h-auto p-6 bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 flex flex-col items-center justify-center gap-3 rounded-lg border border-blue-500/30 ${
                userRole === "owner" ? "" : "col-span-full"
              }`}
            >
              <Zap className="w-8 h-8" />
              <span className="text-base font-semibold text-white dark:text-white light:text-white">G-Student</span>
              <span className="text-xs text-blue-200">View student data</span>
            </Button>
          </div>

          {/* Description */}
          <div className="p-4 bg-white/5 dark:bg-white/5 light:bg-gray-200 border border-white/10 dark:border-white/10 light:border-gray-300 rounded-lg text-center">
            <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-700">
              {userRole === "owner"
                ? "As an owner, you have access to both the admin panel for system management and G-Student for viewing student data. 👑"
                : "Access G-Student to view academic and attendance information."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
