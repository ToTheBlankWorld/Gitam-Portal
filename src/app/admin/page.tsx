"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Users,
  Activity,
  RefreshCw,
  Shield,
  History,
  Settings,
  Zap,
  ArrowRight,
  ServerCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import { PageHeader, StatTile, Panel } from "@/components/dashboard/page-kit";
import { cn } from "@/lib/utils";

interface SearchEntry {
  created_at: string;
}

interface UserSearchLog {
  user_email: string;
  search_count: number;
  last_search: string;
  searches: SearchEntry[];
}

interface Overview {
  totalUsers: number;
  searchingUsers: number;
  totalSearches: number;
  protectedCount: number | null;
  serverEnabled: boolean | null;
  daily: Array<{ label: string; date: string; count: number }>;
}

const EMPTY: Overview = {
  totalUsers: 0,
  searchingUsers: 0,
  totalSearches: 0,
  protectedCount: null,
  serverEnabled: null,
  daily: [],
};

function AdminPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <SkeletonBox width={220} height={32} rounded="md" />
          <SkeletonBox width={180} height={16} rounded="sm" />
        </div>
        <SkeletonBox width={110} height={40} rounded="md" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass p-5 space-y-3">
            <SkeletonBox width={90} height={12} rounded="sm" />
            <SkeletonBox width={70} height={28} rounded="md" />
          </div>
        ))}
      </div>
      <SkeletonBox width="100%" height={300} rounded="md" />
      <SkeletonBox width="100%" height={200} rounded="md" />
    </div>
  );
}

/** Buckets the last 7 days of searches, oldest first. */
function buildDailyTrend(logs: UserSearchLog[]): Overview["daily"] {
  const days: Overview["daily"] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const key = day.toISOString().slice(0, 10);
    buckets.set(key, 0);
    days.push({
      label: day.toLocaleDateString("en-US", { weekday: "short" }),
      date: key,
      count: 0,
    });
  }

  for (const log of logs) {
    for (const search of log.searches ?? []) {
      const key = new Date(search.created_at).toISOString().slice(0, 10);
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
  }

  return days.map((day) => ({ ...day, count: buckets.get(day.date) ?? 0 }));
}

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<Overview>(EMPTY);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const load = async () => {
    const email = localStorage.getItem("userEmail") || "";
    const headers = { "x-user-email": email };

    // Each panel degrades on its own rather than one failure blanking the page.
    const [logsRes, usersRes, protectedRes, serverRes] = await Promise.allSettled([
      fetch("/api/admin/search-history-by-user", { headers }),
      fetch("/api/admin/users", { headers }),
      fetch("/api/admin/protection-list", { headers }),
      fetch("/api/admin/server-settings", { headers }),
    ]);

    const next: Overview = { ...EMPTY };

    if (logsRes.status === "fulfilled") {
      try {
        const json = await logsRes.value.json();
        if (json.success) {
          const logs: UserSearchLog[] = json.userSearchLogs ?? [];
          next.searchingUsers = json.totalUsers ?? logs.length;
          next.totalSearches = json.totalSearches ?? 0;
          next.daily = buildDailyTrend(logs);
        }
      } catch {
        /* leave defaults */
      }
    }

    if (usersRes.status === "fulfilled") {
      try {
        const json = await usersRes.value.json();
        if (json.success) next.totalUsers = json.count ?? (json.users ?? []).length;
      } catch {
        /* leave defaults */
      }
    }

    if (protectedRes.status === "fulfilled") {
      try {
        const json = await protectedRes.value.json();
        if (Array.isArray(json.data)) next.protectedCount = json.data.length;
      } catch {
        /* leave defaults */
      }
    }

    if (serverRes.status === "fulfilled") {
      try {
        const json = await serverRes.value.json();
        if (typeof json.enabled === "boolean") next.serverEnabled = json.enabled;
        else if (typeof json.settings?.enabled === "boolean")
          next.serverEnabled = json.settings.enabled;
      } catch {
        /* leave defaults */
      }
    }

    setData(next);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const peak = useMemo(
    () => Math.max(1, ...data.daily.map((d) => d.count)),
    [data.daily]
  );
  const weekTotal = useMemo(
    () => data.daily.reduce((sum, d) => sum + d.count, 0),
    [data.daily]
  );

  if (loading) return <AdminPageSkeleton />;

  return (
    <div className="space-y-6 pb-10">
      <PageHeader icon={BarChart3} title="Admin Analytics" subtitle="Live system activity">
        <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      {/* Real counts only - these come straight from the admin APIs. */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          icon={Users}
          label="Registered users"
          value={data.totalUsers}
          hint={`${data.searchingUsers} have searched`}
          featured
          index={0}
        />
        <StatTile
          icon={Activity}
          label="Total searches"
          value={data.totalSearches}
          hint={`${weekTotal} in the last 7 days`}
          index={1}
        />
        <StatTile
          icon={Shield}
          label="Protected"
          value={data.protectedCount ?? "--"}
          hint="Registration numbers"
          index={2}
        />
        <StatTile
          icon={ServerCog}
          label="Server"
          value={
            data.serverEnabled === null ? "--" : data.serverEnabled ? "Online" : "Offline"
          }
          tone={data.serverEnabled === false ? "critical" : "good"}
          hint={data.serverEnabled === false ? "Students see maintenance" : "Accepting traffic"}
          index={3}
        />
      </div>

      {/* Search volume - derived from the created_at on each logged search. */}
      <Panel
        icon={Activity}
        title="Search volume"
        subtitle="Last 7 days"
        action={<span className="text-xs text-muted-foreground tnum">{weekTotal} searches</span>}
      >
        {weekTotal === 0 ? (
          <p className="text-sm text-muted-foreground py-10 text-center">
            No searches recorded in the last 7 days.
          </p>
        ) : (
          <div className="flex items-end justify-between gap-2 h-52">
            {data.daily.map((day) => (
              <div key={day.date} className="flex-1 flex flex-col items-center gap-2 group">
                <span className="text-[11px] text-muted-foreground tnum opacity-0 group-hover:opacity-100 transition-opacity">
                  {day.count}
                </span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-violet-600 to-violet-400 transition-all duration-300 group-hover:from-violet-500 group-hover:to-violet-300"
                  style={{ height: `${Math.max(2, (day.count / peak) * 100)}%` }}
                  title={`${day.label}: ${day.count} searches`}
                />
                <span className="text-[11px] text-muted-foreground">{day.label}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel icon={Settings} title="Quick links">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <QuickLink
            onClick={() => router.push("/admin/users")}
            icon={Users}
            title="User Management"
            description="Roles and access control"
          />
          <QuickLink
            onClick={() => router.push("/admin/server-settings")}
            icon={Settings}
            title="Server Settings"
            description="Toggle availability and alerts"
          />
          <QuickLink
            // Was /admin/search-logs, which is not a route - the page is
            // /admin/search-logs-by-user, so this link 404'd.
            onClick={() => router.push("/admin/search-logs-by-user")}
            icon={History}
            title="Search Logs"
            description="Who looked up what"
          />
          <QuickLink
            onClick={() => router.push("/admin/protection-list")}
            icon={Shield}
            title="Protection List"
            description="Blocked registration numbers"
          />
          <QuickLink
            onClick={() => router.push("/admin/rate-limit-control")}
            icon={Zap}
            title="Rate Limit Control"
            description="Daily search quotas"
          />
        </div>
      </Panel>
    </div>
  );
}

function QuickLink({
  onClick,
  icon: Icon,
  title,
  description,
}: {
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-3 p-4 rounded-xl border border-border/60 bg-white/[0.02] hover:bg-white/[0.06] hover:border-violet-500/30 transition-all text-left"
    >
      <span className="grid place-items-center h-9 w-9 rounded-xl bg-violet-500/10 shrink-0">
        <Icon className="h-4 w-4 text-violet-300" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium truncate">{title}</span>
        <span className="block text-xs text-muted-foreground truncate">{description}</span>
      </span>
      <ArrowRight className="h-4 w-4 text-muted-foreground/60 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}
