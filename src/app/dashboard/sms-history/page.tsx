"use client";

import { useState, useEffect, useMemo } from "react";
import {
  MessageCircle,
  RefreshCw,
  AlertTriangle,
  MessageSquare,
  Inbox,
  Search,
  Clock,
  CalendarRange,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { GlearnSMSMessage as SMSMessage } from "@/lib/gitam/glearn";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import {
  PageHeader,
  StatTile,
  EmptyState,
  NoticePanel,
  Pill,
} from "@/components/dashboard/page-kit";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

function SMSHistorySkeleton() {
  return (
    <div className="space-y-3">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="glass p-4 space-y-3">
          <div className="flex items-start gap-3">
            <SkeletonBox width={32} height={32} rounded="lg" />
            <div className="flex-1 space-y-2">
              <SkeletonBox width="35%" height={12} rounded="sm" />
              <SkeletonBox width="90%" height={14} rounded="sm" />
              <SkeletonBox width="65%" height={14} rounded="sm" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** glearn sends "Feb  3 2026  8:01PM" - collapse the padding before parsing. */
function parseSmsDate(raw: string): Date | null {
  const date = new Date(raw.replace(/\s+/g, " ").trim());
  return isNaN(date.getTime()) ? null : date;
}

function formatDate(raw: string) {
  const date = parseSmsDate(raw);
  if (!date) return raw;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDayHeading(raw: string) {
  const date = parseSmsDate(raw);
  if (!date) return "Undated";
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Cheap topic tag so a long list is scannable at a glance. */
function classify(text: string): { label: string; className: string } {
  const t = text.toLowerCase();
  if (t.includes("attendance") || t.includes("absent"))
    return { label: "Attendance", className: "bg-amber-500/10 text-amber-400" };
  if (t.includes("fee") || t.includes("payment") || t.includes("paid"))
    return { label: "Fees", className: "bg-emerald-500/10 text-emerald-400" };
  if (t.includes("exam") || t.includes("marks") || t.includes("result"))
    return { label: "Exams", className: "bg-blue-500/10 text-blue-400" };
  return { label: "General", className: "bg-foreground/[0.09] text-foreground/80" };
}

export default function SMSHistoryPage() {
  const [messages, setMessages] = useState<SMSMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // 0 = current semester not resolved yet; avoids fetching for a guessed semester.
  const [selectedSemester, setSelectedSemester] = useState<number>(0);
  const [currentSemester, setCurrentSemester] = useState<number>(0);

  useEffect(() => {
    const fetchStudentProfile = async () => {
      try {
        const response = await fetch("/api/v2/student/profile");
        const data = await response.json();
        const semNum = parseInt(String(data.profile?.semester ?? data.semester ?? ""), 10) || 1;
        setCurrentSemester(semNum);
        setSelectedSemester(semNum);
      } catch {
        setCurrentSemester(1);
        setSelectedSemester(1);
      }
    };

    fetchStudentProfile();
  }, []);

  useEffect(() => {
    if (selectedSemester > 0) fetchSMSHistory();
  }, [selectedSemester]);

  const fetchSMSHistory = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/v2/student/sms-history?semester=${selectedSemester}`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        setMessages([]);
        setError(data.error || "Failed to fetch SMS history");
        return;
      }

      setMessages(data.data ?? []);
    } catch (err) {
      setMessages([]);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.sms_description?.toLowerCase().includes(q));
  }, [messages, query]);

  // Newest first, then bucketed by calendar day.
  const groups = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => {
      const da = parseSmsDate(a.date_and_time)?.getTime() ?? 0;
      const db = parseSmsDate(b.date_and_time)?.getTime() ?? 0;
      return db - da;
    });

    const buckets = new Map<string, SMSMessage[]>();
    for (const message of sorted) {
      const key = formatDayHeading(message.date_and_time);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(message);
      else buckets.set(key, [message]);
    }
    return Array.from(buckets.entries());
  }, [filtered]);

  const latest = useMemo(() => {
    const stamps = messages
      .map((m) => parseSmsDate(m.date_and_time))
      .filter((d): d is Date => d !== null)
      .sort((a, b) => b.getTime() - a.getTime());
    return stamps[0] ?? null;
  }, [messages]);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={MessageCircle}
        title="SMS History"
        subtitle="Every SMS GITAM sent to your registered number"
      >
        <Button variant="outline" onClick={fetchSMSHistory} disabled={loading || !selectedSemester}>
          <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatTile
          icon={Inbox}
          label="Messages"
          value={loading ? "--" : messages.length}
          hint={
            query.trim() && !loading ? `${filtered.length} match the search` : "In this semester"
          }
        />
        <StatTile
          icon={CalendarRange}
          label="Semester"
          value={selectedSemester || "--"}
          hint={selectedSemester === currentSemester ? "Current semester" : undefined}
        />
        <StatTile
          icon={Clock}
          label="Most recent"
          value={
            latest
              ? latest.toLocaleDateString("en-US", { day: "2-digit", month: "short" })
              : "--"
          }
          hint={latest ? latest.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : undefined}
        />
      </div>

      {/* Semester selector */}
      <div className="flex gap-2 flex-wrap">
        {SEMESTERS.map((sem) => (
          <Pill
            key={sem}
            active={selectedSemester === sem}
            onClick={() => setSelectedSemester(sem)}
            label={`Sem ${sem}`}
            sub={sem === currentSemester ? "Current" : undefined}
          />
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
        <Input
          placeholder="Search message text..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10 pr-10 h-11 bg-foreground/[0.05] border-border/60"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/70 hover:text-foreground/80"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {error && (
        <NoticePanel
          tone="critical"
          icon={AlertTriangle}
          title="Could not load SMS history"
          body={error}
          action={
            <Button variant="outline" size="sm" onClick={fetchSMSHistory}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          }
        />
      )}

      {loading && <SMSHistorySkeleton />}

      {!loading && !error && groups.length === 0 && (
        <EmptyState
          icon={MessageSquare}
          title={
            query.trim()
              ? `No message matches "${query.trim()}"`
              : `No messages in semester ${selectedSemester}`
          }
          body={
            query.trim()
              ? "Try a shorter search term or pick another semester."
              : "GITAM sent nothing to your registered number this semester."
          }
        />
      )}

      {!loading &&
        groups.map(([day, items]) => (
          <div key={day} className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-muted-foreground">{day}</span>
              <span className="h-px flex-1 bg-foreground/[0.09]" />
              <span className="text-xs text-muted-foreground/60 tnum">{items.length}</span>
            </div>

            {items.map((message, index) => {
              const tag = classify(message.sms_description || "");
              return (
                <div
                  key={`${day}-${index}`}
                  className="glass p-4 transition-colors hover:bg-white/[0.07]"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-blue-500/10 shrink-0">
                      <MessageSquare className="w-4 h-4 text-blue-400" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1.5">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[11px] font-medium",
                            tag.className
                          )}
                        >
                          {tag.label}
                        </span>
                        <span className="text-xs text-muted-foreground/70 tnum ml-auto">
                          {formatDate(message.date_and_time)}
                        </span>
                      </div>

                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                        {message.sms_description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
