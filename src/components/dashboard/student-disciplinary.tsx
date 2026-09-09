"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Gavel,
  RefreshCw,
  AlertTriangle,
  FileWarning,
  User,
  Calendar,
  Search,
  X,
  ShieldAlert,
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
import type { GlearnDisciplinary } from "@/lib/gitam/glearn";

/** "08-Jan-2026 09:51 AM" -> Date or null. */
function parseLoggedAt(raw: string): Date | null {
  const date = new Date(raw.replace(/\s+/g, " ").trim());
  return isNaN(date.getTime()) ? null : date;
}

function formatLoggedAt(raw: string): string {
  const date = parseLoggedAt(raw);
  if (!date) return raw;
  return date.toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/** Segregate cases by severity so a long list is scannable. */
function classify(name: string): "safe" | "warning" | "critical" {
  const t = name.toLowerCase();
  if (/(ragging|intoxicat|assault|violence|abuse|harass|fight|conflict|misuse)/.test(t))
    return "critical";
  if (/disciplinary|miscond|unauthori|violat/.test(t)) return "warning";
  return "safe";
}

const TONE_STYLES = {
  safe: { fg: "text-emerald-400", bg: "bg-emerald-500/10", ring: "ring-emerald-500/20" },
  warning: { fg: "text-amber-400", bg: "bg-amber-500/10", ring: "ring-amber-500/20" },
  critical: { fg: "text-red-400", bg: "bg-red-500/10", ring: "ring-red-500/20" },
} as const;

function DisciplinarySkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={96} rounded="lg" />
        ))}
      </div>
      {[...Array(3)].map((_, i) => (
        <SkeletonBox key={i} width="100%" height={140} rounded="lg" />
      ))}
    </div>
  );
}

export function StudentDisciplinary() {
  const [data, setData] = useState<GlearnDisciplinary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/v2/student/disciplinary", { cache: "no-store" });
      const json = await response.json();

      if (!response.ok || !json.success) {
        setData(null);
        setError(json.error || "Failed to fetch disciplinary records");
        return;
      }

      setData(json.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const cases = data?.cases ?? [];
  const criticalCount = useMemo(() => cases.filter((c) => classify(c.remarks) === "critical").length, [cases]);
  const latest = cases[0] || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter((c) => `${c.remarks} ${c.reportedBy} ${c.loggedAt}`.toLowerCase().includes(q));
  }, [cases, query]);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={Gavel}
        title="Disciplinary Records"
        subtitle="Incidents filed against your registration"
      >
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatTile
          icon={FileWarning}
          label="Total cases"
          value={loading ? "--" : cases.length}
          hint="incidents on record"
          index={1}
        />
        <StatTile
          icon={ShieldAlert}
          label="Serious cases"
          value={loading ? "--" : criticalCount}
          hint="assault / ragging / intoxication"
          tone={criticalCount > 0 ? "critical" : "good"}
          index={2}
        />
        <StatTile
          icon={Calendar}
          label="Most recent"
          value={
            !loading && latest
              ? parseLoggedAt(latest.loggedAt)
                ? parseLoggedAt(latest.loggedAt)!.toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" })
                : "--"
              : "--"
          }
          hint={!loading && latest ? "last incident filed" : undefined}
          index={3}
        />
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
        <Input
          placeholder="Search incident details..."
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
          title="Could not load disciplinary records"
          body={error}
          action={
            <Button variant="outline" size="sm" onClick={fetchData}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          }
        />
      )}

      {loading && <DisciplinarySkeleton />}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon={ShieldAlert}
          title={
            query.trim()
              ? `No cases match "${query.trim()}"`
              : "No disciplinary records"
          }
          body={
            query.trim()
              ? "Try a shorter search term."
              : "There are no incidents filed against your registration. Keep it that way."
          }
        />
      )}

      {!loading &&
        filtered.map((record, index) => {
          const tone = classify(record.remarks);
          const styles = TONE_STYLES[tone];
          return (
            <Stagger key={record.id || index} index={index}>
              <div className={cn("glass p-5 ring-1", styles.ring)}>
                <div className="flex items-start gap-4">
                  <div className={cn("grid place-items-center h-10 w-10 rounded-xl shrink-0", styles.bg)}>
                    <Gavel className={cn("h-4.5 w-4.5", styles.fg)} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      {record.regdno && (
                        <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-medium", styles.bg, styles.fg)}>
                          Reg: {record.regdno}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground/70 tnum ml-auto">
                        {formatLoggedAt(record.loggedAt)}
                      </span>
                    </div>

                    <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                      {record.remarks}
                    </p>

                    {record.reportedBy && (
                      <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground/70">
                        <User className="w-3.5 h-3.5" />
                        <span>Reported by {record.reportedBy}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Stagger>
          );
        })}
    </div>
  );
}