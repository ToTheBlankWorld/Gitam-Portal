"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  CalendarClock,
  Clock,
  Download,
  Hash,
  Loader2,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
  ChevronDown,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import { PageHeader, StatTile, Panel, Pill, EmptyState } from "@/components/dashboard/page-kit";
import { ColumnChart } from "@/components/admin/column-chart";
import { cn } from "@/lib/utils";

type RangeKey = "day" | "week" | "month";

interface Bucket {
  key: string;
  label: string;
  count: number;
  uniqueUsers: number;
}

interface RangeSummary {
  label: string;
  from: string;
  to: string;
  total: number;
  uniqueUsers: number;
  uniqueRegNos: number;
  topRegNos: Array<{
    reg_no: string;
    searched_name?: string;
    count: number;
    searchers: string[];
    last_at: string;
  }>;
  topUsers: Array<{
    user_email: string;
    full_name?: string;
    count: number;
    last_at: string;
  }>;
}

interface DayReport {
  date: string;
  label: string;
  weekday: string;
  count: number;
  uniqueUsers: number;
  searches: Array<{
    id: string;
    reg_no: string;
    searched_name?: string;
    user_email: string;
    full_name?: string;
    created_at: string;
  }>;
}

interface Analytics {
  timezone: string;
  generatedAt: string;
  totals: {
    today: number;
    yesterday: number;
    uniqueUsersToday: number;
    thisWeek: number;
    lastWeek: number;
    thisMonth: number;
    lastMonth: number;
    allTime: number;
  };
  series: { daily: Bucket[]; weekly: Bucket[]; monthly: Bucket[] };
  hourlyToday: Array<{ hour: number; label: string; count: number }>;
  ranges: Record<RangeKey, RangeSummary>;
  dayReport: DayReport[];
}

const RANGE_META: Record<
  RangeKey,
  { title: string; sub: string; icon: typeof CalendarDays; series: keyof Analytics["series"]; seriesLabel: string }
> = {
  day: { title: "Day", sub: "Today", icon: CalendarDays, series: "daily", seriesLabel: "Last 30 days" },
  week: { title: "Week", sub: "Mon - Sun", icon: CalendarRange, series: "weekly", seriesLabel: "Last 12 weeks" },
  month: { title: "Month", sub: "Calendar", icon: CalendarClock, series: "monthly", seriesLabel: "Last 12 months" },
};

/** Renders a timestamp in IST, the timezone every number on this page uses. */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
function istTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  return d.toLocaleString("en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
function istClock(iso: string) {
  const d = new Date(new Date(iso).getTime() + IST_OFFSET_MS);
  return d.toLocaleTimeString("en-US", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  });
}

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <SkeletonBox width={240} height={32} rounded="md" />
          <SkeletonBox width={190} height={16} rounded="sm" />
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
      <SkeletonBox width="100%" height={280} rounded="md" />
      <div className="grid gap-4 lg:grid-cols-2">
        <SkeletonBox width="100%" height={260} rounded="md" />
        <SkeletonBox width="100%" height={260} rounded="md" />
      </div>
      <SkeletonBox width="100%" height={320} rounded="md" />
    </div>
  );
}

/** Percent change vs the previous comparable period, null when there is no base. */
function delta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

export default function AdminSearchAnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>("day");
  const [query, setQuery] = useState("");
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  useEffect(() => {
    const boot = async () => {
      // Authorization is decided server-side from the session/identity cookie;
      // a missing localStorage email must not bounce the owner out.
      await load();
      setLoading(false);
    };
    boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = async () => {
    try {
      setError(null);
      const email = localStorage.getItem("userEmail") || "";
      const response = await fetch("/api/admin/search-analytics", {
        headers: { "x-user-email": email },
      });

      if (!response.ok) {
        let message = `HTTP ${response.status}`;
        try {
          const json = await response.json();
          message = json.error || json.details || message;
        } catch {
          /* keep the status text */
        }
        setError(message);
        return;
      }

      const json = await response.json();
      if (!json.success) {
        setError(json.error || "Failed to load analytics");
        return;
      }
      setData(json as Analytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const summary = data?.ranges[range];
  const series = data ? data.series[RANGE_META[range].series] : [];
  const peak = useMemo(() => Math.max(1, ...series.map((b) => b.count)), [series]);

  const filteredDays = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.dayReport;
    return data.dayReport
      .map((day) => ({
        ...day,
        searches: day.searches.filter(
          (s) =>
            s.reg_no.toLowerCase().includes(q) ||
            s.user_email.toLowerCase().includes(q) ||
            (s.full_name || "").toLowerCase().includes(q) ||
            (s.searched_name || "").toLowerCase().includes(q)
        ),
      }))
      .filter((day) => day.searches.length > 0);
  }, [data, query]);

  const exportCSV = () => {
    if (!data) return;
    const rows = [["Date (IST)", "Weekday", "Time (IST)", "Registration No", "Student Name", "Searched By", "User Name"]];
    for (const day of filteredDays) {
      for (const s of day.searches) {
        rows.push([
          day.date,
          day.weekday,
          istClock(s.created_at),
          s.reg_no,
          s.searched_name || "",
          s.user_email,
          s.full_name || "",
        ]);
      }
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `search-report-daywise-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <PageSkeleton />;

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader icon={BarChart3} title="Search Analytics" subtitle="Day / week / month reports" />
        <div className="glass p-6 ring-1 ring-red-500/20 flex gap-4">
          <div className="grid place-items-center h-9 w-9 rounded-xl bg-red-500/10 shrink-0">
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm text-red-400">Could not load analytics</p>
            <p className="text-sm text-muted-foreground mt-1 break-words">{error}</p>
            <Button variant="outline" className="mt-4 gap-2" onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
              Try again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const t = data.totals;
  const dayDelta = delta(t.today, t.yesterday);
  const weekDelta = delta(t.thisWeek, t.lastWeek);
  const monthDelta = delta(t.thisMonth, t.lastMonth);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={BarChart3}
        title="Search Analytics"
        subtitle={`Reg-no lookups by day, week and month - ${data.timezone}`}
      >
        <Button variant="outline" onClick={handleRefresh} disabled={refreshing} className="gap-2">
          <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
          Refresh
        </Button>
        <Button onClick={exportCSV} className="gap-2">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </PageHeader>

      {/* Headline counts, each with its own previous-period comparison. */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          icon={CalendarDays}
          label="Searches today"
          value={t.today}
          hint={
            dayDelta === null
              ? `${t.uniqueUsersToday} users searched`
              : `${dayDelta >= 0 ? "+" : ""}${dayDelta}% vs yesterday (${t.yesterday})`
          }
          featured
          index={0}
        />
        <StatTile
          icon={Users}
          label="Users today"
          value={t.uniqueUsersToday}
          hint={`${data.ranges.day.uniqueRegNos} distinct reg numbers`}
          index={1}
        />
        <StatTile
          icon={CalendarRange}
          label="This week"
          value={t.thisWeek}
          hint={
            weekDelta === null
              ? `Last week ${t.lastWeek}`
              : `${weekDelta >= 0 ? "+" : ""}${weekDelta}% vs last week`
          }
          index={2}
        />
        <StatTile
          icon={CalendarClock}
          label="This month"
          value={t.thisMonth}
          hint={
            monthDelta === null
              ? `All time ${t.allTime}`
              : `${monthDelta >= 0 ? "+" : ""}${monthDelta}% vs last month`
          }
          index={3}
        />
      </div>

      {/* Range switch drives the trend chart and both top-N tables below. */}
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(RANGE_META) as RangeKey[]).map((key) => (
          <Pill
            key={key}
            active={range === key}
            onClick={() => setRange(key)}
            label={RANGE_META[key].title}
            sub={`${data.ranges[key].total} searches`}
            icon={RANGE_META[key].icon}
          />
        ))}
        <span className="text-xs text-muted-foreground ml-auto">
          Updated {istTime(data.generatedAt)} IST
        </span>
      </div>

      <Panel
        icon={TrendingUp}
        title="Search volume"
        subtitle={RANGE_META[range].seriesLabel}
        action={
          <span className="text-xs text-muted-foreground tnum">
            peak {peak} · avg {Math.round(series.reduce((s, b) => s + b.count, 0) / Math.max(1, series.length))}
          </span>
        }
      >
        {series.every((b) => b.count === 0) ? (
          <p className="text-sm text-muted-foreground py-10 text-center">
            No searches recorded in this window.
          </p>
        ) : (
          <ColumnChart
            data={series.map((b) => ({
              key: b.key,
              label: b.label,
              value: b.count,
              sub: `${b.uniqueUsers} user${b.uniqueUsers === 1 ? "" : "s"}`,
            }))}
            height={280}
          />
        )}
      </Panel>

      {/* Hour-of-day shape for today - shows when the load actually arrives. */}
      <Panel
        icon={Clock}
        title="Today by hour"
        subtitle="IST"
        action={<span className="text-xs text-muted-foreground tnum">{t.today} searches</span>}
      >
        {t.today === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Nothing searched today yet.</p>
        ) : (
          <ColumnChart
            data={data.hourlyToday.map((h) => ({
              key: String(h.hour),
              label: h.label,
              value: h.count,
            }))}
            height={200}
            labelEvery={3}
          />
        )}
      </Panel>

      {/* Who and what, scoped to the selected range. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          icon={Hash}
          title="Most searched reg numbers"
          subtitle={`${summary!.label} · ${summary!.uniqueRegNos} distinct`}
        >
          {summary!.topRegNos.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No lookups in this range.</p>
          ) : (
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto scrollbar-thin pr-1">
              {summary!.topRegNos.map((reg, i) => (
                <div
                  key={reg.reg_no}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-border/60 bg-white/[0.02]"
                >
                  <span className="grid place-items-center h-6 w-6 rounded-lg bg-violet-500/10 text-[11px] font-semibold text-violet-300 tnum shrink-0">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate tnum">{reg.reg_no}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {reg.searched_name || "Name not captured"} · {reg.searchers.length} searcher
                      {reg.searchers.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tnum shrink-0">{reg.count}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          icon={Users}
          title="Most active users"
          subtitle={`${summary!.label} · ${summary!.uniqueUsers} users`}
        >
          {summary!.topUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No users searched in this range.</p>
          ) : (
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto scrollbar-thin pr-1">
              {summary!.topUsers.map((user, i) => (
                <div
                  key={user.user_email}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-border/60 bg-white/[0.02]"
                >
                  <span className="grid place-items-center h-6 w-6 rounded-full bg-blue-600 text-[10px] font-bold text-white shrink-0">
                    {(user.full_name || user.user_email)[0]?.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{user.full_name || user.user_email}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {user.full_name ? `${user.user_email} · ` : ""}last {istTime(user.last_at)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tnum shrink-0">{user.count}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* The day-wise report itself: expand a date to see every lookup on it. */}
      <Panel
        icon={CalendarDays}
        title="Day-wise report"
        subtitle="Last 30 days - expand a day for the reg numbers searched"
        action={
          <div className="relative w-full max-w-[220px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Filter reg no / user"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 pl-8 text-xs bg-foreground/[0.06]"
            />
          </div>
        }
      >
        {filteredDays.length === 0 ? (
          <EmptyState
            icon={Search}
            title={query ? "No matches" : "No searches in the last 30 days"}
            body={query ? "No reg number or user matches that filter." : undefined}
          />
        ) : (
          <div className="space-y-2">
            {filteredDays.map((day) => {
              const open = expandedDay === day.date;
              return (
                <div
                  key={day.date}
                  className="rounded-xl border border-border/60 bg-white/[0.02] overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedDay(open ? null : day.date)}
                    className="w-full flex items-center gap-3 p-3.5 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="grid place-items-center h-9 w-9 rounded-xl bg-violet-500/10 shrink-0">
                      <CalendarDays className="h-4 w-4 text-violet-300" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{day.label}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {day.weekday} · {day.uniqueUsers} user{day.uniqueUsers === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tnum shrink-0">{day.searches.length}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-muted-foreground shrink-0 transition-transform",
                        open && "rotate-180"
                      )}
                    />
                  </button>

                  {open && (
                    <div className="border-t border-border/60 divide-y divide-border/40 max-h-[420px] overflow-y-auto scrollbar-thin">
                      {day.searches.map((s) => (
                        <div key={s.id} className="flex items-center gap-3 px-3.5 py-2.5">
                          <span className="text-[11px] text-muted-foreground tnum w-16 shrink-0">
                            {istClock(s.created_at)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate tnum">{s.reg_no}</p>
                            {s.searched_name && (
                              <p className="text-[11px] text-muted-foreground truncate">
                                {s.searched_name}
                              </p>
                            )}
                          </div>
                          <div className="min-w-0 hidden sm:block text-right">
                            <p className="text-xs truncate max-w-[200px]">
                              {s.full_name || s.user_email}
                            </p>
                            {s.full_name && (
                              <p className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                                {s.user_email}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <p className="text-[11px] text-muted-foreground/70 text-center">
        Counts come from <span className="tnum">search_history</span>, which stores one row per
        user + registration number pair - a user re-opening the same reg number is not counted twice.
      </p>
    </div>
  );
}
