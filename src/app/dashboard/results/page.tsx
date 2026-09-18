"use client";

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import {
  GraduationCap,
  Award,
  Layers,
  AlertTriangle,
  TrendingUp,
  RefreshCw,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import { PageHeader } from "@/components/dashboard/page-kit";

// Validated against the dark chart surface (#1a1a19) with the dataviz six-checks:
// lightness band, chroma floor, CVD separation, normal-vision floor, contrast.
const ACCENT = "#3b82f6";
const CRITICAL = "#ef4444";

interface Sessional {
  type: string;
  label: string;
  marks: string;
  grade: string;
  gradePoints: number | null;
  month: string;
}

interface ResultSubject {
  code: string;
  name: string;
  grade: string;
  gradePoints: number | null;
  credits: number;
  category: string;
  subjectType: string;
  resultType: string;
  revalued: boolean;
  passed: boolean;
  internal: string;
  sessionals: Sessional[];
}

interface ResultSemester {
  semester: number;
  month: string;
  year: string;
  subjects: ResultSubject[];
  performance: { semester: string; sgpa: string; cgpa: string; credits: string };
}

interface Backlog {
  code: string;
  name: string;
  semester: number;
  grade: string;
  credits: number;
  category: string;
  month: string;
  year: string;
}

interface ResultsData {
  success: boolean;
  error?: string;
  currentSemester: number;
  lastGradedSemester: number;
  latestCgpa: string | null;
  totalCredits: string | null;
  gradeDistribution: Array<{ grade: string; count: number }>;
  backlogs: Backlog[];
  semesters: ResultSemester[];
}

const CATEGORY_LABELS: Record<string, string> = {
  UC: "Universal Core",
  FC: "Foundation Core",
  PC: "Program Core",
  PE: "Program Elective",
  OE: "Open Elective",
};

function ResultsSkeleton() {
  return (
    <div className="space-y-6">
      <SkeletonBox width={200} height={28} rounded="md" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass p-4 space-y-3">
            <SkeletonBox width={80} height={12} rounded="sm" />
            <SkeletonBox width={60} height={28} rounded="md" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonBox width="100%" height={260} rounded="md" />
        <SkeletonBox width="100%" height={260} rounded="md" />
      </div>
      <SkeletonBox width="100%" height={320} rounded="md" />
    </div>
  );
}

export default function ResultsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<ResultsData | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<number | null>(null);

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    try {
      const response = await fetch("/api/v2/student/results");
      const json: ResultsData = await response.json();
      setData(json);
      if (json.semesters?.length) {
        setSelectedSemester((prev) => prev ?? json.semesters[json.semesters.length - 1].semester);
      }
    } catch (error) {
      console.error("Error fetching results:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchResults();
    setRefreshing(false);
  };

  const semesters = data?.semesters ?? [];
  const backlogs = data?.backlogs ?? [];

  const active = useMemo(
    () => semesters.find((s) => s.semester === selectedSemester) ?? null,
    [semesters, selectedSemester]
  );

  const trend = useMemo(
    () =>
      semesters
        .map((s) => ({ semester: s.semester, sgpa: parseFloat(s.performance.sgpa) }))
        .filter((p) => Number.isFinite(p.sgpa)),
    [semesters]
  );

  const totals = useMemo(() => {
    const all = semesters.flatMap((s) => s.subjects);
    return {
      subjects: all.length,
      earned: all.filter((s) => s.passed).reduce((sum, s) => sum + s.credits, 0),
    };
  }, [semesters]);

  if (loading) return <ResultsSkeleton />;

  if (!data?.success) {
    return (
      <div className="glass p-12 text-center">
        <AlertTriangle className="h-14 w-14 mx-auto mb-4 text-muted-foreground/60" />
        <h3 className="text-lg font-semibold text-foreground mb-1">Results unavailable</h3>
        <p className="text-muted-foreground text-sm mb-4">
          {data?.error ?? "Could not reach the GITAM results service."}
        </p>
        <Button variant="outline" onClick={handleRefresh}>
          <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={GraduationCap}
        title="Results"
        subtitle={`${semesters.length} semesters graded • ${totals.subjects} courses on record`}
      >
        <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      {/* Headline numbers - a hero number, not a chart */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass p-5">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-2">
            <Award className="h-4 w-4" />
            CGPA
          </div>
          <div className="text-4xl font-semibold text-foreground tnum leading-none">
            {data.latestCgpa ? parseFloat(data.latestCgpa).toFixed(2) : "--"}
            <span className="text-base font-normal text-muted-foreground/70"> / 10</span>
          </div>
        </div>
        <StatTile
          icon={Layers}
          label="Credits earned"
          value={totals.earned}
          hint={data.totalCredits ? `${data.totalCredits} cumulative` : undefined}
        />
        <StatTile
          icon={GraduationCap}
          label="Last graded"
          value={data.lastGradedSemester ? `Sem ${data.lastGradedSemester}` : "--"}
          hint={data.currentSemester ? `Currently sem ${data.currentSemester}` : undefined}
        />
        <StatTile
          icon={AlertTriangle}
          label="Backlogs"
          value={backlogs.length}
          critical={backlogs.length > 0}
        />
      </div>

      {/* Status callout - icon + label, never colour alone */}
      {backlogs.length > 0 && (
        <div
          className="rounded-xl border p-4 flex items-start gap-3"
          style={{ borderColor: `${CRITICAL}55`, background: `${CRITICAL}14` }}
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: CRITICAL }} />
          <div className="min-w-0">
            <p className="font-medium text-foreground text-sm">
              {backlogs.length} backlog{backlogs.length > 1 ? "s" : ""} to clear
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {backlogs
                .map((b) => `${b.code} · ${b.name} (Sem ${b.semester}, ${b.credits} cr)`)
                .join("  •  ")}
            </p>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SgpaTrendChart points={trend} />
        <GradeDistributionChart distribution={data.gradeDistribution ?? []} />
      </div>

      {/* Semester selector */}
      {semesters.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {semesters.map((sem) => {
            const sgpa = parseFloat(sem.performance.sgpa);
            const active = selectedSemester === sem.semester;
            return (
              <button
                key={sem.semester}
                onClick={() => setSelectedSemester(sem.semester)}
                className={cn(
                  "px-3 py-2 rounded-lg border text-left transition-colors",
                  active
                    ? "bg-gitamrepo-blue text-black border-gitamrepo-blue"
                    : "bg-foreground/[0.05] text-foreground/80 border-border/60 hover:bg-foreground/[0.09]"
                )}
              >
                <div className="text-sm font-medium leading-tight">Sem {sem.semester}</div>
                <div
                  className={cn(
                    "text-[11px] tnum",
                    active ? "text-black/70" : "text-muted-foreground/70"
                  )}
                >
                  {Number.isFinite(sgpa) ? `SGPA ${sgpa.toFixed(2)}` : "--"}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Marksheet - also serves as the table view for the charts above */}
      {active && <SemesterTable semester={active} />}
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  critical,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | string;
  hint?: string;
  critical?: boolean;
}) {
  return (
    <div className="glass p-5">
      <div className="flex items-center gap-2 text-muted-foreground text-xs mb-2">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div
        className="text-2xl font-semibold tracking-tight tnum leading-none text-foreground"
        style={critical ? { color: CRITICAL } : undefined}
      >
        {value}
      </div>
      {hint && <p className="text-[11px] text-muted-foreground/70 mt-2">{hint}</p>}
    </div>
  );
}

/**
 * Change over time, one series -> line with markers. No legend box: the title
 * names the series. Latest point is direct-labelled; the rest surface on hover.
 */
function SgpaTrendChart({ points }: { points: Array<{ semester: number; sgpa: number }> }) {
  const [hover, setHover] = useState<number | null>(null);

  const W = 640;
  const H = 240;
  const PAD = { top: 22, right: 26, bottom: 34, left: 34 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  if (points.length === 0) {
    return (
      <ChartCard title="SGPA by semester">
        <EmptyChart message="No graded semesters yet." />
      </ChartCard>
    );
  }

  const x = (i: number) =>
    PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (Math.max(0, Math.min(10, v)) / 10) * plotH;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.sgpa)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${PAD.top + plotH} L${x(0)},${PAD.top + plotH} Z`;
  const last = points.length - 1;
  const shown = hover ?? last;
  const band = plotW / Math.max(points.length, 2);

  return (
    <ChartCard
      title="SGPA by semester"
      subtitle={`Latest ${points[last].sgpa.toFixed(2)} · scale 0–10`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img">
        {/* Recessive gridlines */}
        {[0, 2, 4, 6, 8, 10].map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="rgba(255,255,255,0.07)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={PAD.left - 8}
              y={y(tick) + 4}
              textAnchor="end"
              className="fill-gray-500"
              fontSize={11}
            >
              {tick}
            </text>
          </g>
        ))}

        <path d={area} fill={ACCENT} opacity={0.12} />
        <path
          d={line}
          fill="none"
          stroke={ACCENT}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {points.map((p, i) => (
          <g key={p.semester}>
            {/* Hit target wider than the mark */}
            <rect
              x={x(i) - band / 2}
              y={PAD.top}
              width={band}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <title>{`Semester ${p.semester}: SGPA ${p.sgpa.toFixed(2)}`}</title>
            </rect>
            {/* 2px surface ring keeps overlapping marks separable */}
            <circle
              cx={x(i)}
              cy={y(p.sgpa)}
              r={i === shown ? 5.5 : 4}
              fill={ACCENT}
              stroke="#1a1a19"
              strokeWidth={2}
              pointerEvents="none"
            />
            <text
              x={x(i)}
              y={H - 12}
              textAnchor="middle"
              className={i === shown ? "fill-gray-300" : "fill-gray-500"}
              fontSize={11}
              pointerEvents="none"
            >
              S{p.semester}
            </text>
          </g>
        ))}

        {/* Selective direct label - never a number on every point */}
        <text
          x={x(shown)}
          y={y(points[shown].sgpa) - 12}
          textAnchor={shown === last && points.length > 1 ? "end" : "middle"}
          className="fill-white"
          fontSize={12}
          fontWeight={600}
          pointerEvents="none"
        >
          {points[shown].sgpa.toFixed(2)}
        </text>
      </svg>
    </ChartCard>
  );
}

/**
 * Magnitude across ordered categories -> horizontal bars, one measure.
 * F keeps the reserved critical colour and is icon + label tagged, never colour alone.
 */
function GradeDistributionChart({
  distribution,
}: {
  distribution: Array<{ grade: string; count: number }>;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...distribution.map((d) => d.count));
  const total = distribution.reduce((sum, d) => sum + d.count, 0);

  if (distribution.length === 0) {
    return (
      <ChartCard title="Grade distribution">
        <EmptyChart message="No grades recorded yet." />
      </ChartCard>
    );
  }

  return (
    <ChartCard title="Grade distribution" subtitle={`${total} graded courses`}>
      {/* Surface gap between adjacent bars */}
      <div className="flex flex-col gap-[6px]">
        {distribution.map((d) => {
          const fail = d.grade === "F";
          return (
            <div
              key={d.grade}
              className="flex items-center gap-3"
              onMouseEnter={() => setHover(d.grade)}
              onMouseLeave={() => setHover(null)}
              title={`${d.grade}: ${d.count} of ${total} courses`}
            >
              <span className="w-8 shrink-0 text-right text-xs font-mono text-muted-foreground">
                {d.grade}
              </span>
              <div className="flex-1 h-6 rounded bg-white/[0.04] overflow-hidden">
                <div
                  className="h-full rounded-r-[4px] transition-[width,opacity] duration-200"
                  style={{
                    width: `${(d.count / max) * 100}%`,
                    background: fail ? CRITICAL : ACCENT,
                    opacity: hover && hover !== d.grade ? 0.55 : 1,
                  }}
                />
              </div>
              <span className="w-14 shrink-0 text-xs tnum text-foreground/80 flex items-center gap-1">
                {fail && <AlertTriangle className="h-3 w-3" style={{ color: CRITICAL }} />}
                {d.count}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground/70 mt-4">
        O 10 · A+ 9 · A 8 · B+ 7 · B 6 · C 5 · P 4 · S satisfactory · F fail
      </p>
    </ChartCard>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass p-5"
    >
      <div className="mb-4">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-gitamrepo-blue" />
          {title}
        </h3>
        {subtitle && <p className="text-xs text-muted-foreground/70 mt-1">{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-40 flex items-center justify-center text-sm text-muted-foreground/70">{message}</div>
  );
}

function SemesterTable({ semester }: { semester: ResultSemester }) {
  const sgpa = parseFloat(semester.performance.sgpa);
  const cgpa = parseFloat(semester.performance.cgpa);
  const hasSessionals = semester.subjects.some((s) => s.sessionals.length > 0);
  const hasInternal = semester.subjects.some((s) => s.internal);

  const sessionalOf = (subject: ResultSubject, type: string) =>
    subject.sessionals.find((s) => s.type === type);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-gitamrepo-blue" />
          Semester {semester.semester}
          {semester.month && (
            <span className="text-xs font-normal text-muted-foreground/70">
              {semester.month} {semester.year}
            </span>
          )}
        </h3>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span>
            SGPA{" "}
            <strong className="text-foreground tnum">
              {Number.isFinite(sgpa) ? sgpa.toFixed(2) : "--"}
            </strong>
          </span>
          <span>
            CGPA{" "}
            <strong className="text-foreground tnum">
              {Number.isFinite(cgpa) ? cgpa.toFixed(2) : "--"}
            </strong>
          </span>
          <span>
            Credits{" "}
            <strong className="text-foreground tnum">
              {semester.performance.credits || "--"}
            </strong>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border/60 bg-white/[0.02]">
              <th className="text-left font-medium text-muted-foreground py-2.5 px-5 whitespace-nowrap">Code</th>
              <th className="text-left font-medium text-muted-foreground py-2.5 px-3">Course</th>
              <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Category</th>
              {hasInternal && (
                <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">
                  Internal
                </th>
              )}
              {hasSessionals && (
                <>
                  <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">S1</th>
                  <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">S2</th>
                </>
              )}
              <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Credits</th>
              <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Grade</th>
              <th className="text-center font-medium text-muted-foreground py-2.5 px-5 whitespace-nowrap">Points</th>
            </tr>
          </thead>
          <tbody>
            {semester.subjects.map((subject) => {
              const s1 = sessionalOf(subject, "S1");
              const s2 = sessionalOf(subject, "S2");
              return (
                <tr
                  key={subject.code}
                  className="border-b border-border/40 last:border-0 hover:bg-foreground/[0.05] transition-colors"
                >
                  <td className="py-3 px-5 whitespace-nowrap">
                    <span className="font-mono text-xs px-2 py-1 rounded bg-foreground/[0.05] text-foreground/80">
                      {subject.code}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-foreground">
                    {subject.name || "--"}
                    {subject.revalued && (
                      <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground/70">
                        revalued
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-muted-foreground text-xs">
                    <span title={CATEGORY_LABELS[subject.category] || subject.category}>
                      {subject.category || "--"}
                    </span>
                  </td>
                  {hasInternal && (
                    <td className="py-3 px-3 text-center text-foreground/80 tnum">
                      {subject.internal || "--"}
                    </td>
                  )}
                  {hasSessionals && (
                    <>
                      <td className="py-3 px-3 text-center text-foreground/80 tnum">
                        {s1 ? `${s1.marks}${s1.grade ? ` · ${s1.grade}` : ""}` : "--"}
                      </td>
                      <td className="py-3 px-3 text-center text-foreground/80 tnum">
                        {s2 ? `${s2.marks}${s2.grade ? ` · ${s2.grade}` : ""}` : "--"}
                      </td>
                    </>
                  )}
                  <td className="py-3 px-3 text-center text-foreground/80 tnum">
                    {subject.credits}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {subject.grade ? (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                        style={
                          subject.passed
                            ? { background: "rgba(255,255,255,0.07)", color: "#e5e7eb" }
                            : { background: `${CRITICAL}22`, color: CRITICAL }
                        }
                      >
                        {!subject.passed && <AlertTriangle className="h-3 w-3" />}
                        {subject.grade}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-white/[0.04] text-muted-foreground/70">
                        {subject.sessionals.length > 0 ? "Ongoing" : "--"}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-5 text-center font-semibold text-foreground tnum">
                    {subject.gradePoints ?? "--"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}
