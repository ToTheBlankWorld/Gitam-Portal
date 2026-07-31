"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, TrendingUp, Clock, Users, Activity, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function AdminPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <SkeletonBox width={200} height={32} rounded="md" />
          <SkeletonBox width={180} height={16} rounded="sm" />
        </div>
        <SkeletonBox width={100} height={40} rounded="md" />
      </div>

      {/* Key Metrics skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
            <div className="flex items-start justify-between mb-4">
              <SkeletonBox width={44} height={44} rounded="lg" />
              <SkeletonBox width={40} height={20} rounded="sm" />
            </div>
            <SkeletonBox width={80} height={14} rounded="sm" className="mb-2" />
            <SkeletonBox width={60} height={28} rounded="md" className="mb-2" />
            <SkeletonBox width={70} height={12} rounded="sm" />
          </div>
        ))}
      </div>

      {/* Chart skeleton */}
      <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-2">
            <SkeletonBox width={120} height={20} rounded="sm" />
            <SkeletonBox width={80} height={14} rounded="sm" />
          </div>
          <SkeletonBox width={60} height={20} rounded="sm" />
        </div>
        
        <div className="h-64 flex items-end justify-around gap-2 px-2">
          {[65, 45, 52, 71, 68, 92, 85].map((height, index) => (
            <div key={index} className="flex-1 flex flex-col items-center gap-2">
              <SkeletonBox width="100%" height={`${height}%`} rounded="lg" />
              <SkeletonBox width={40} height={12} rounded="sm" />
            </div>
          ))}
        </div>
      </div>

      {/* Quick links skeleton */}
      <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
        <SkeletonBox width={100} height={20} rounded="sm" className="mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="p-4 border border-white/10 rounded-lg">
              <SkeletonBox width="60%" height={18} rounded="sm" className="mb-2" />
              <SkeletonBox width="80%" height={14} rounded="sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [userRole, setUserRole] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  const handleRefresh = async () => {
    setRefreshing(true);
    // Simulate refresh
    await new Promise(resolve => setTimeout(resolve, 1000));
    setRefreshing(false);
  };

  if (loading) {
    return <AdminPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">Admin Analytics</h1>
          <p className="text-gray-400">System performance and insights</p>
        </div>
        <Button
          onClick={handleRefresh}
          disabled={refreshing}
          className="gap-2 bg-blue-600 hover:bg-blue-700"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Users */}
        <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2.5 bg-blue-500/20 rounded-lg">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-green-400 text-sm font-medium">+12%</span>
          </div>
          <h3 className="text-gray-400 text-sm mb-1">Active Users</h3>
          <div className="text-2xl font-bold text-white">2,845</div>
          <p className="text-gray-500 text-xs mt-2">Last 30 days</p>
        </div>

        {/* Total Sessions */}
        <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2.5 bg-purple-500/20 rounded-lg">
              <Activity className="w-5 h-5 text-purple-400" />
            </div>
            <span className="text-green-400 text-sm font-medium">+8%</span>
          </div>
          <h3 className="text-gray-400 text-sm mb-1">Total Sessions</h3>
          <div className="text-2xl font-bold text-white">12,549</div>
          <p className="text-gray-500 text-xs mt-2">Current period</p>
        </div>

        {/* Avg. Session Time */}
        <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2.5 bg-yellow-500/20 rounded-lg">
              <Clock className="w-5 h-5 text-yellow-400" />
            </div>
            <span className="text-red-400 text-sm font-medium">-3%</span>
          </div>
          <h3 className="text-gray-400 text-sm mb-1">Avg. Session Time</h3>
          <div className="text-2xl font-bold text-white">4m 32s</div>
          <p className="text-gray-500 text-xs mt-2">Average duration</p>
        </div>

        {/* System Health */}
        <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="p-2.5 bg-green-500/20 rounded-lg">
              <BarChart3 className="w-5 h-5 text-green-400" />
            </div>
            <span className="text-green-400 text-sm font-medium">100%</span>
          </div>
          <h3 className="text-gray-400 text-sm mb-1">System Health</h3>
          <div className="text-2xl font-bold text-white">Optimal</div>
          <p className="text-gray-500 text-xs mt-2">All systems operational</p>
        </div>
      </div>

      {/* Analytics Chart Area */}
      <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-white mb-1">Usage Trend</h2>
            <p className="text-gray-400 text-sm">Last 7 days</p>
          </div>
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <TrendingUp className="w-4 h-4" />
            <span>+16.2%</span>
          </div>
        </div>
        
        {/* Simple Bar Chart Representation */}
        <div className="h-64 flex items-end justify-around gap-2 px-2">
          {[65, 45, 52, 71, 68, 92, 85].map((height, index) => (
            <div key={index} className="flex-1 flex flex-col items-center gap-2">
              <div className="w-full bg-gradient-to-t from-blue-500 to-blue-400 rounded-t opacity-80 hover:opacity-100 transition-opacity"
                style={{ height: `${(height / 100) * 100}%` }}
              />
              <span className="text-xs text-gray-400">Day {index + 1}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Links */}
      <div className="bg-gitamrepo-dark-light border border-white/10 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Quick Links</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button onClick={() => router.push("/admin/users")} 
            className="p-4 border border-white/10 rounded-lg hover:border-white/20 hover:bg-white/5 transition-all text-left">
            <h3 className="text-white font-medium mb-1">User Management</h3>
            <p className="text-gray-400 text-sm">Access controls & roles via sidebar</p>
          </button>
          <button onClick={() => router.push("/admin/server-settings")} 
            className="p-4 border border-white/10 rounded-lg hover:border-white/20 hover:bg-white/5 transition-all text-left">
            <h3 className="text-white font-medium mb-1">Server Settings</h3>
            <p className="text-gray-400 text-sm">Configure system settings via sidebar</p>
          </button>
          <button onClick={() => router.push("/admin/search-logs")} 
            className="p-4 border border-white/10 rounded-lg hover:border-white/20 hover:bg-white/5 transition-all text-left">
            <h3 className="text-white font-medium mb-1">Search Logs</h3>
            <p className="text-gray-400 text-sm">Monitor search activity</p>
          </button>
          <button onClick={() => router.push("/admin/protection-list")} 
            className="p-4 border border-white/10 rounded-lg hover:border-white/20 hover:bg-white/5 transition-all text-left">
            <h3 className="text-white font-medium mb-1">Protection List</h3>
            <p className="text-gray-400 text-sm">Manage protected registrations via sidebar</p>
          </button>
        </div>
      </div>
    </div>
  );
}
