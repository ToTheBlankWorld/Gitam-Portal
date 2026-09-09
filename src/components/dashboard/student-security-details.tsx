"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Clock,
  LogIn,
  LogOut,
  Inbox,
  Moon,
  DoorOpen,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  PageHeader,
  StatTile,
  EmptyState,
  NoticePanel,
  Stagger,
} from "@/components/dashboard/page-kit";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import type { GlearnSecurity } from "@/lib/gitam/glearn";
import {
  parseSecurityDate,
  formatMonthLabel,
  monthKeyOf,
} from "@/lib/gitam/security-format";

const ACCENT = "#3b82f6";

/** Pick the month buckets present in the data, newest first. */
const monthOptionsOf = (entries: GlearnSecurity["entries"]) => {
  const set = new Set(entries.map((e) => monthKeyOf(e.date)));
  return Array.from(set)
    .filter(Boolean)
    .sort((a, b) => (a < b ? 1 : -1));
};

/** Tally used by April-size segments: total entries in a month, and nights stayed. */
function monthAggregates(entries: GlearnSecurity["entries"], key: string) {
  const inMonth = entries.filter((e) => monthKeyOf(e.date) === key);
  return {
    total: inMonth.length,
    nights: inMonth.filter((e) => e.nightStay).length,
  };
}

function SecuritySkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={96} rounded="lg" />
        ))}
      </div>
      {[...Array(3)].map((_, i) => (
        <SkeletonBox key={i} width="100%" height={64} rounded="lg" />
      ))}
    </div>
  );
}

export function StudentSecurityDetails() {
  const [security, setSecurity] = useState<GlearnSecurity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState<string>("all");
  const [query, setQuery] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/v2/student/security-details", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setSecurity(null);
        setError(data.error || "Failed to fetch security details");
        return;
      }

      setSecurity(data.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const entries = security?.entries ?? [];

  const months = useMemo(() => monthOptionsOf(entries), [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (month !== "all" && monthKeyOf(e.date) !== month) return false;
      if (q) {
        const hay = `${e.date} ${e.checkIn} ${e.checkOut}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, month, query]);

  const totalNights = useMemo(() => entries.filter((e) => e.nightStay).length, [entries]);

  const latest = useMemo(
    () => entries[entries.length - 1] ?? null,
    [entries]
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={ShieldCheck}
        title="Security Log"
        subtitle="Your gate and hostel entry–exit record"
      >
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          icon={Inbox}
          label="Days logged"
          value={loading ? "--" : entries.length}
          hint="total entry–exit rows"
          index={1}
        />
        <StatTile
          icon={Moon}
          label="Night stays"
          value={loading ? "--" : totalNights}
          hint="no checkout that day"
          tone={totalNights > 0 ? "good" : "default"}
          index={2}
        />
        <StatTile
          icon={Clock}
          label="Most recent"
          value={
            !loading && latest
              ? latest.date
              : "--"
          }
          hint={latest ? `${latest.checkOut || latest.checkIn} (${latest.checkOut ? "out" : "in"})` : undefined}
          index={3}
        />
        <StatTile
          icon={LogOut}
          label="This month"
          value={loading ? "--" : security?.currentMonthCount ?? 0}
          hint={security?.currentMonth ?? undefined}
          index={4}
        />
      </div>

      {months.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setMonth("all")}
            className={cn(
              "px-3.5 py-2 rounded-xl border text-left transition-all duration-200 flex items-center gap-2",
              month === "all"
                ? "bg-primary/15 text-primary border-primary/40 shadow-glow"
                : "bg-white/[0.03] text-muted-foreground border-border/60 hover:text-foreground"
            )}
          >
            <IconPill label="All" detail={entries.length} />
          </button>
          {months.map((m) => {
            const agg = monthAggregates(entries, m);
            return (
              <button
                key={m}
                onClick={() => setMonth(m)}
                className={cn(
                  "px-3.5 py-2 rounded-xl border text-left transition-all duration-200 flex items-center gap-2",
                  month === m
                    ? "bg-primary/15 text-primary border-primary/40 shadow-glow"
                    : "bg-white/[0.03] text-muted-foreground border-border/60 hover:text-foreground"
                )}
              >
                <IconPill label={formatMonthLabel(m)} detail={agg.total} sub={agg.nights ? `${agg.nights} nights` : undefined} />
              </button>
            );
          })}
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
        <Input
          placeholder="Search date or time..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10 pr-10 h-11 bg-foreground/[0.05] border-border/60"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/70 hover:text-foreground/80"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {error && (
        <NoticePanel
          tone="critical"
          icon={AlertTriangle}
          title="Could not load security details"
          body={error}
          action={
            <Button variant="outline" size="sm" onClick={fetchData}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          }
        />
      )}

      {loading && <SecuritySkeleton />}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon={DoorOpen}
          title={
            query.trim()
              ? `No entries match "${query.trim()}"`
              : month !== "all"
              ? `No entries in ${formatMonthLabel(month)}`
              : "No security entries recorded"
          }
          body={
            query.trim()
              ? "Try a shorter search term or pick another month."
              : "There are no gate entry–exit records for you yet."
          }
        />
      )}

      {!loading &&
        filtered.length > 0 &&
        (month === "all"
          ? filtered.map((entry, index) => (
              <Stagger key={`${entry.date}-${index}`} index={index}>
                <SecurityRow entry={entry} />
              </Stagger>
            ))
          : <GroupedSecurityList entries={filtered} />)}
    </div>
  );
}

function IconPill({
  label,
  detail,
  sub,
}: {
  label: string;
  detail: number;
  sub?: string;
}) {
  return (
    <span>
      <span className="flex items-center gap-2">
        <span className="block text-sm font-medium leading-tight">{label}</span>
        <span className={cn("text-xs tnum rounded-full px-1.5 py-0.5 bg-white/[0.06] text-muted-foreground")}>
          {detail}
        </span>
      </span>
      {sub && <span className="block text-[11px] text-muted-foreground/60 leading-tight">{sub}</span>}
    </span>
  );
}

function GroupedSecurityList({ entries }: { entries: GlearnSecurity["entries"] }) {
  const groups = useMemo(() => {
    const buckets = new Map<string, GlearnSecurity["entries"]>();
    for (const e of entries) {
      const key = formatMonthLabel(monthKeyOf(e.date)) || e.date;
      const list = buckets.get(key) || [];
      list.push(e);
      buckets.set(key, list);
    }
    return Array.from(buckets.entries());
  }, [entries]);

  return (
    <div className="space-y-6">
      {groups.map(([label, items]) => (
        <div key={label} className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
            <span className="h-px flex-1 bg-foreground/[0.09]" />
            <span className="text-xs text-muted-foreground/60 tnum">{items.length}</span>
          </div>

          {items.map((entry, index) => (
            <SecurityRow key={`${label}-${entry.date}-${index}`} entry={entry} />
          ))}
        </div>
      ))}
    </div>
  );
}

function SecurityRow({ entry }: { entry: GlearnSecurity["entries"][number] }) {
  const date = parseSecurityDate(entry.date);

  // Nightly in that never got logged out = the campus thinks you stayed in.
  // To avoid yellow on every normal single-entry day, only flag rows shown with
  // a real check-in and no check-out.
  const nightStay = entry.hasCheckIn && !entry.hasCheckOut;

  return (
    <div
      className="glass p-4 flex items-center gap-4 transition-colors hover:bg-white/[0.07]"
      data-entry-date={entry.date}
    >
      <div
        className="relative h-9 w-1 rounded-full self-stretch shrink-0"
        style={{ background: ACCENT }}
        aria-hidden="true"
      />

      {/* Date bucket (renders even when a row has no times) */}
      <div className="min-w-[44px] flex flex-col items-center shrink-0">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground/60">
          {date ? date.toLocaleDateString("en-US", { month: "short" }) : "--"}
        </span>
        <span className="text-xl font-semibold tnum leading-tight">
          {date ? date.getDate() : "--"}
        </span>
        <span className="text-[10px] text-muted-foreground/60">
          {date ? date.getFullYear() : ""}
        </span>
      </div>

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
        {entry.hasCheckIn ? (
          <div className="flex items-center gap-2 text-sm">
            <LogIn className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-muted-foreground">{entry.checkIn}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground/50">
            <LogIn className="w-4 h-4 shrink-0" />
            <span>—</span>
          </div>
        )}

        {nightStay ? (
          <span className="inline-flex items-center gap-1.5 w-fit px-2 py-1 rounded-full bg-amber-500/10 text-amber-400 text-[11px] font-medium">
            <Moon className="w-3 h-3" />
            Night stay
          </span>
        ) : entry.hasCheckOut ? (
          <div className="flex items-center gap-2 text-sm">
            <LogOut className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="text-muted-foreground">{entry.checkOut}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}