"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Users, Settings, BarChart3, AlertTriangle } from "lucide-react";

export default function AdminPage() {
  const router = useRouter();
  const [userRole, setUserRole] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const email = localStorage.getItem("userEmail") || "";
        if (!email) {
          router.push("/");
          return;
        }

        const response = await fetch("/api/admin/check-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });

        if (!response.ok) {
          router.push("/dashboard");
          return;
        }

        const data = await response.json();
        if (!data.hasAccess) {
          router.push("/dashboard");
          return;
        }

        setUserRole(data.role);
      } catch (error) {
        console.error("Error checking access:", error);
        router.push("/dashboard");
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-purple-600/30 border-t-purple-600 rounded-full animate-spin mx-auto" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-purple-600/20 to-blue-600/20 border border-purple-500/30 rounded-lg p-6">
        <h1 className="text-2xl font-bold text-white mb-2">Admin Panel</h1>
        <p className="text-gray-400">Manage users, settings, and server configuration</p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Users Card */}
        <Card className="bg-chitti-dark-light border-white/10 p-6 hover:border-white/20 transition-colors cursor-pointer"
          onClick={() => router.push("/admin/users")}
        >
          <div className="flex items-start justify-between mb-4">
            <div className="p-3 bg-blue-500/20 rounded-lg">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">User Management</h3>
          <p className="text-sm text-gray-400">Manage all users and their roles</p>
        </Card>

        {/* Server Settings Card */}
        <Card className="bg-chitti-dark-light border-white/10 p-6 hover:border-white/20 transition-colors cursor-pointer"
          onClick={() => router.push("/admin/server-settings")}
        >
          <div className="flex items-start justify-between mb-4">
            <div className="p-3 bg-purple-500/20 rounded-lg">
              <Settings className="w-6 h-6 text-purple-400" />
            </div>
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">Server Settings</h3>
          <p className="text-sm text-gray-400">Configure server status and settings</p>
        </Card>

        {/* Stats Card */}
        <Card className="bg-chitti-dark-light border-white/10 p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="p-3 bg-green-500/20 rounded-lg">
              <BarChart3 className="w-6 h-6 text-green-400" />
            </div>
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">Statistics</h3>
          <p className="text-sm text-gray-400">System overview and analytics</p>
        </Card>
      </div>
    </div>
  );
}
