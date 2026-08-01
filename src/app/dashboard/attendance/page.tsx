"use client";

import { useState, useEffect, useMemo } from "react";
import {
  CalendarCheck,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Target,
  RefreshCw,
  Calculator,
  ListFilter,
  Clock,
  ArrowDownUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, getAttendanceColor, getAttendanceProgressColor } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import {
  PageHeader,
  StatTile,
  Panel,
  EmptyState,
  NoticePanel,
  Pill,
} from "@/components/dashboard/page-kit";

const MIN_REQUIRED = 75;

interface AttendanceRecord {
  code: string;
  name: string;
  total: number;
  present: number;
  absent: number;
  percentage: number;
  isLab: boolean;
}

interface DailyClassCounts {
  monday: number;
  tuesday: number;
  wednesday: number;
  thursday: number;
  friday: number;
}

type View = "all" | "risk" | "labs" | "calculator";

const DAYS: Array<{ key: keyof DailyClassCounts; label: string }> = [
  { key: "monday", label: "Mon" },
  { key: "tuesday", label: "Tue" },
  { key: "wednesday", label: "Wed" },
  { key: "thursday", label: "Thu" },
  { key: "friday", label: "Fri" },
];

function AttendanceSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <SkeletonBox width={220} height={32} rounded="md" />
        <SkeletonBox width={120} height={36} rounded="md" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass p-5 space-y-3">
            <SkeletonBox width={90} height={12} rounded="sm" />
            <SkeletonBox width={70} height={26} rounded="md" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={92} rounded="md" />
        ))}
      </div>
    </div>
  );
}

export default function AttendancePage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [overall, setOverall] = useState(0);
  const [dailyClassCounts, setDailyClassCounts] = useState<DailyClassCounts>({
    monday: 0,
    tuesday: 0,
    wednesday: 0,
    thursday: 0,
    friday: 0,
  });

  const [view, setView] = useState<View>("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | "none">("none");
  const [whatIfPresent, setWhatIfPresent] = useState(0);
  const [whatIfAbsent, setWhatIfAbsent] = useState(0);

  useEffect(() => {
    fetchAttendance();
  }, []);

  const fetchAttendance = async () => {
    try {
      const response = await fetch("/api/v2/student/attendance");
      const data = await response.json();

      if (!data.success) {
        // The route answers 200 with unavailable:true when the upstream is gone.
        setUnavailable(true);
        setRecords([]);
        setOverall(0);
        return;
      }

      setUnavailable(false);
      setRecords(
        (data.records ?? []).map(
          (r: {
            courseCode: string;
            courseName: string;
            totalClasses: number;
            present: number;
            absent: number;
            percentage: number;
          }) => ({
            code: r.courseCode,
            name: r.courseName,
            total: r.totalClasses,
            present: r.present,
            absent: r.absent,
            percentage: r.percentage,
            isLab:
              r.courseCode.includes("P") || r.courseName.toLowerCase().includes("lab"),
          })
        )
      );
      setOverall(data.overall ?? 0);
      if (data.dailyClassCounts) setDailyClassCounts(data.dailyClassCounts);
    } catch (error) {
      console.error("Error fetching attendance:", error);
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAttendance();
    setRefreshing(false);
  };

  const totals = useMemo(
    () => ({
      classes: records.reduce((sum, c) => sum + (c.total || 0), 0),
      present: records.reduce((sum, c) => sum + (c.present || 0), 0),
      atRisk: records.filter((c) => c.percentage < MIN_REQUIRED).length,
      labs: records.filter((c) => c.isLab).length,
    }),
    [records]
  );

  const sorted = useMemo(() => {
    if (sortOrder === "none") return records;
    return [...records].sort((a, b) =>
      sortOrder === "asc" ? a.percentage - b.percentage : b.percentage - a.percentage
    );
  }, [records, sortOrder]);

  const weekTotal = Object.values(dailyClassCounts).reduce((a, b) => a + b, 0);

  if (loading) return <AttendanceSkeleton />;

  const header = (
    <PageHeader
      icon={CalendarCheck}
      title="Attendance"
      subtitle={
        unavailable ? undefined : `${records.length} courses • ${MIN_REQUIRED}% required to sit exams`
      }
    >
      {!unavailable && (
        <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
          Retry
        </Button>
      )}
    </PageHeader>
  );

  // No fabricated numbers while there is no working feed.
  if (unavailable || records.length === 0) {
    return (
      <div className="space-y-6 pb-10">
        {header}
        <div className="glass px-6 py-20 text-center">
          <div className="inline-flex p-4 rounded-full bg-blue-500/10 mb-5">
            <Clock className="h-7 w-7 text-blue-400" />
          </div>
          <p className="text-xl font-semibold text-foreground">
            Coming soon
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {header}

      {/* Headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass p-5">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-2">
            <CalendarCheck className="h-4 w-4" />
            Overall
          </div>
          <div className={cn("text-4xl font-semibold tnum leading-none", getAttendanceColor(overall))}>
            {overall.toFixed(1)}
            <span className="text-base font-normal text-muted-foreground/70">%</span>
          </div>
          <div className="h-1.5 rounded-full bg-foreground/[0.09] overflow-hidden mt-3">
            <div
              className={cn("h-full rounded-full", getAttendanceProgressColor(overall))}
              style={{ width: `${Math.min(100, overall)}%` }}
            />
          </div>
        </div>
        <StatTile icon={Target} label="Courses" value={records.length} hint="This semester" />
        <StatTile
          icon={AlertTriangle}
          label="Below 75%"
          value={totals.atRisk}
          tone={totals.atRisk > 0 ? "critical" : "good"}
          hint={totals.atRisk > 0 ? "Exam eligibility at risk" : "All clear"}
        />
        <StatTile
          icon={ListFilter}
          label="Classes attended"
          value={totals.classes > 0 ? `${totals.present}/${totals.classes}` : "--"}
          hint={totals.classes === 0 ? "Upstream reports percentage only" : undefined}
        />
      </div>

      {totals.atRisk > 0 && (
        <NoticePanel
          tone="critical"
          icon={AlertTriangle}
          title={`${totals.atRisk} course${totals.atRisk > 1 ? "s" : ""} below ${MIN_REQUIRED}%`}
          body={records
            .filter((c) => c.percentage < MIN_REQUIRED)
            .sort((a, b) => a.percentage - b.percentage)
            .map((c) => `${c.code} (${c.percentage.toFixed(1)}%)`)
            .join("  •  ")}
        />
      )}

      {/* View selector */}
      <div className="flex gap-2 flex-wrap">
        <Pill active={view === "all"} onClick={() => setView("all")} label="All courses" sub={`${records.length}`} />
        <Pill active={view === "risk"} onClick={() => setView("risk")} label="At risk" sub={`${totals.atRisk}`} />
        <Pill active={view === "labs"} onClick={() => setView("labs")} label="Labs" sub={`${totals.labs}`} />
        <Pill
          active={view === "calculator"}
          onClick={() => setView("calculator")}
          label="What-if"
          icon={Calculator}
        />
      </div>

      {view === "all" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground/70">{sorted.length} courses</p>
            <button
              onClick={() =>
                setSortOrder(sortOrder === "asc" ? "desc" : sortOrder === "desc" ? "none" : "asc")
              }
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              {sortOrder === "asc" ? "Lowest first" : sortOrder === "desc" ? "Highest first" : "Sort"}
            </button>
          </div>

          {sorted.map((course) => (
            <CourseRow key={course.code} course={course} />
          ))}
        </div>
      )}

      {view === "risk" &&
        (totals.atRisk === 0 ? (
          <EmptyState
            icon={Target}
            title={`Every course is above ${MIN_REQUIRED}%`}
            body="Nothing at risk right now."
          />
        ) : (
          <div className="space-y-3">
            {records
              .filter((c) => c.percentage < MIN_REQUIRED)
              .sort((a, b) => a.percentage - b.percentage)
              .map((course) => (
                <CourseRow key={course.code} course={course} showGap />
              ))}
          </div>
        ))}

      {view === "labs" &&
        (totals.labs === 0 ? (
          <EmptyState icon={ListFilter} title="No labs detected" body="No course code or title in this semester looks like a lab." />
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {records
              .filter((c) => c.isLab)
              .map((course) => (
                <CourseRow key={course.code} course={course} />
              ))}
          </div>
        ))}

      {view === "calculator" && (
        <Panel icon={Calculator} title="What-if calculator" subtitle="Project your overall attendance">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-6">
              <Stepper
                label="Attend"
                tone="good"
                value={whatIfPresent}
                max={60}
                onChange={setWhatIfPresent}
                days={dailyClassCounts}
                weekTotal={weekTotal}
              />
              <Stepper
                label="Skip"
                tone="critical"
                value={whatIfAbsent}
                max={30}
                onChange={setWhatIfAbsent}
                days={dailyClassCounts}
                weekTotal={weekTotal}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setWhatIfPresent(0);
                  setWhatIfAbsent(0);
                }}
              >
                Reset
              </Button>
            </div>

            <Projection
              overall={overall}
              totalClasses={totals.classes}
              totalPresent={totals.present}
              addPresent={whatIfPresent}
              addAbsent={whatIfAbsent}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}

function CourseRow({ course, showGap }: { course: AttendanceRecord; showGap?: boolean }) {
  const critical = course.percentage < MIN_REQUIRED;

  return (
    <div className="glass p-4 transition-colors hover:bg-white/[0.07]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-foreground/[0.09] text-foreground/80">
              {course.code}
            </span>
            {course.isLab && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-400">
                Lab
              </span>
            )}
            {critical && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-500/10 text-red-400">
                <AlertTriangle className="h-3 w-3" />
                Below {MIN_REQUIRED}%
              </span>
            )}
          </div>
          <h3 className="text-sm font-medium text-foreground mt-2 truncate">
            {course.name}
          </h3>
        </div>

        <div className="text-right shrink-0">
          <p className={cn("text-2xl font-semibold tracking-tight tnum leading-none", getAttendanceColor(course.percentage))}>
            {course.percentage.toFixed(1)}%
          </p>
          {course.total > 0 && (
            <p className="text-[11px] text-muted-foreground/70 mt-1 tnum">
              {course.present}/{course.total} classes
            </p>
          )}
          {showGap && (
            <p className="text-[11px] text-amber-400 mt-1 tnum">
              {(MIN_REQUIRED - course.percentage).toFixed(1)}% short
            </p>
          )}
        </div>
      </div>

      <div className="h-1.5 rounded-full bg-foreground/[0.09] overflow-hidden mt-3">
        <div
          className={cn("h-full rounded-full", getAttendanceProgressColor(course.percentage))}
          style={{ width: `${Math.min(100, course.percentage)}%` }}
        />
      </div>
    </div>
  );
}

function Stepper({
  label,
  tone,
  value,
  max,
  onChange,
  days,
  weekTotal,
}: {
  label: string;
  tone: "good" | "critical";
  value: number;
  max: number;
  onChange: (n: number) => void;
  days: DailyClassCounts;
  weekTotal: number;
}) {
  const styles =
    tone === "good"
      ? { text: "text-emerald-400", bg: "bg-emerald-500/10", accent: "accent-emerald-500" }
      : { text: "text-red-400", bg: "bg-red-500/10", accent: "accent-red-500" };

  return (
    <div>
      <label className="block text-xs text-muted-foreground mb-2">{label} the next</label>

      {weekTotal > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {DAYS.map(({ key, label: dayLabel }) => (
            <button
              key={key}
              onClick={() => onChange(value + (days[key] || 0))}
              className={cn(
                "px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors hover:brightness-125",
                styles.bg,
                styles.text
              )}
            >
              {dayLabel} +{days[key] || 0}
            </button>
          ))}
          <button
            onClick={() => onChange(value + weekTotal)}
            className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-foreground/[0.09] text-foreground/80 hover:bg-white/15 transition-colors"
          >
            Week +{weekTotal}
          </button>
        </div>
      )}

      <div className="flex items-center gap-4">
        <input
          type="range"
          min={0}
          max={max}
          value={Math.min(value, max)}
          onChange={(e) => onChange(Number(e.target.value))}
          className={cn("flex-1", styles.accent)}
        />
        <input
          type="number"
          min={0}
          value={value}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
          className={cn(
            "w-16 text-center text-lg font-semibold tnum rounded-lg py-1",
            styles.bg,
            styles.text
          )}
        />
      </div>
      <p className="text-[11px] text-muted-foreground/70 mt-1">classes</p>
    </div>
  );
}

function Projection({
  overall,
  totalClasses,
  totalPresent,
  addPresent,
  addAbsent,
}: {
  overall: number;
  totalClasses: number;
  totalPresent: number;
  addPresent: number;
  addAbsent: number;
}) {
  // The upstream sometimes reports percentage only; derive counts from it in that case.
  const baseTotal = totalClasses > 0 ? totalClasses : 100;
  const basePresent = totalPresent > 0 ? totalPresent : (overall / 100) * baseTotal;

  const newPresent = basePresent + addPresent;
  const newTotal = baseTotal + addPresent + addAbsent;
  const projected = newTotal > 0 ? (newPresent / newTotal) * 100 : 0;
  const delta = projected - overall;
  const touched = addPresent > 0 || addAbsent > 0;

  // Classes needed at 100% attendance to climb back to the requirement.
  const needed = Math.max(
    0,
    Math.ceil((MIN_REQUIRED / 100) * newTotal - newPresent) /
      (1 - MIN_REQUIRED / 100)
  );

  return (
    <div className="rounded-xl bg-foreground/[0.05] p-5">
      <p className="text-xs text-muted-foreground mb-3">Your attendance would become</p>

      <div className="flex items-end gap-3">
        <span className={cn("text-5xl font-semibold tnum leading-none", getAttendanceColor(projected))}>
          {projected.toFixed(2)}%
        </span>
        {touched && (
          <span
            className={cn(
              "flex items-center gap-1 text-sm font-medium mb-1",
              delta >= 0 ? "text-emerald-400" : "text-red-400"
            )}
          >
            {delta >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            {delta >= 0 ? "+" : ""}
            {delta.toFixed(2)}
          </span>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground/70 mt-2 tnum">
        {Math.round(newPresent)} of {newTotal} classes
      </p>

      <div className="h-2 rounded-full bg-foreground/[0.09] overflow-hidden mt-4">
        <div
          className={cn("h-full rounded-full transition-all", getAttendanceProgressColor(projected))}
          style={{ width: `${Math.min(100, projected)}%` }}
        />
      </div>

      <div className="mt-4 flex items-start gap-2 text-sm">
        {projected >= MIN_REQUIRED ? (
          <>
            <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-emerald-400">Above the {MIN_REQUIRED}% requirement.</p>
          </>
        ) : (
          <>
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-amber-400">
              Still short. {Math.ceil(needed)} more classes at full attendance would clear{" "}
              {MIN_REQUIRED}%.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
