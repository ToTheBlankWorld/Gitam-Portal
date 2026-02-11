"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Settings, Zap } from "lucide-react";

export default function OwnerChoicePage() {
  const router = useRouter();

  const handleAdminPanel = () => {
    router.push("/admin");
  };

  const handleGitamRepo = () => {
    // Mark that user chose G-Repo (persist across navigations)
    localStorage.setItem("ownerChosenGRepo", "true");
    // Redirect to the regular G-Repo dashboard (registration number page)
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-4">
      <div className="w-full max-w-lg">
        <div className="rounded-xl border border-white/10 bg-chitti-dark-light p-8 space-y-8">
          {/* Header */}
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold text-white">Welcome, Owner!</h1>
            <p className="text-gray-400">Choose where you want to go</p>
          </div>

          {/* Choice Cards */}
          <div className="grid grid-cols-2 gap-4">
            {/* Admin Panel Card */}
            <Button
              onClick={handleAdminPanel}
              className="h-auto p-6 bg-gradient-to-br from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 flex flex-col items-center justify-center gap-3 rounded-lg border border-purple-500/30"
            >
              <Settings className="w-8 h-8" />
              <span className="text-base font-semibold text-white">Admin Panel</span>
              <span className="text-xs text-purple-200">Manage users & settings</span>
            </Button>

            {/* G-Repo Card */}
            <Button
              onClick={handleGitamRepo}
              className="h-auto p-6 bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 flex flex-col items-center justify-center gap-3 rounded-lg border border-blue-500/30"
            >
              <Zap className="w-8 h-8" />
              <span className="text-base font-semibold text-white">G-Repo</span>
              <span className="text-xs text-blue-200">View student data</span>
            </Button>
          </div>

          {/* Description */}
          <div className="p-4 bg-white/5 border border-white/10 rounded-lg text-center">
            <p className="text-sm text-gray-400">
              As an owner, you have access to both the admin panel for system management and G-Repo for viewing student data.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
