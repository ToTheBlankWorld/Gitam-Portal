"use client";

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { BookOpen, Search, GraduationCap, Award, Layers, FlaskConical, Library } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/page-kit";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function CoursesPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <SkeletonBox width={180} height={28} rounded="md" />
        <SkeletonBox width={240} height={16} rounded="sm" />
      </div>
      <div className="glass p-6 space-y-3">
        <SkeletonBox width={160} height={20} rounded="md" />
        {[...Array(4)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={28} rounded="sm" />
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        {[...Array(8)].map((_, i) => (
          <SkeletonBox key={i} width={64} height={36} rounded="md" />
        ))}
      </div>
      <div className="glass p-6 space-y-3">
        {[...Array(8)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={40} rounded="sm" />
        ))}
      </div>
    </div>
  );
}

interface Course {
  courseCode: string;
  courseName: string;
  courseType: string;
  category: string;
  audit: string;
  credits: number;
  section?: string;
}

interface Semester {
  semester: number;
  isRegular: boolean;
  totalCredits: number;
  courses: Course[];
}

interface CreditRow {
  label: string;
  values: Record<string, number>;
  colors: Record<string, string>;
  total: number;
  totalColor: string;
}

interface Credits {
  columns: string[];
  rows: CreditRow[];
  student: {
    regdno: string;
    name: string;
    batch: string;
    semester: number | null;
    branchCode: string;
    deptCode: string;
  } | null;
}

// glearn ships bare CBCS codes; spell them out for the UI.
const CATEGORY_LABELS: Record<string, string> = {
  UC: "Universal Core",
  FC: "Foundation Core",
  PC: "Program Core",
  PE: "Program Elective",
  OE: "Open Elective",
};

const CATEGORY_STYLES: Record<string, string> = {
  UC: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  FC: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  PC: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  PE: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  OE: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

// course_type: T = theory only, P = practical only, TP = theory + practical.
const TYPE_LABELS: Record<string, string> = {
  T: "Theory",
  P: "Practical",
  TP: "Theory + Lab",
};

const isLab = (code: string) => code.endsWith("P");

export default function CoursesPage() {
  const [loading, setLoading] = useState(true);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [currentSemester, setCurrentSemester] = useState<number | null>(null);
  const [credits, setCredits] = useState<Credits | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSemester, setSelectedSemester] = useState<number | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [coursesRes, creditsRes] = await Promise.all([
        fetch("/api/student/courses"),
        fetch("/api/v2/student/credits"),
      ]);

      const [coursesData, creditsData] = await Promise.all([
        coursesRes.json(),
        creditsRes.json(),
      ]);

      if (coursesData.success) {
        const list: Semester[] = coursesData.semesters || [];
        setSemesters(list);
        setCurrentSemester(coursesData.currentSemester ?? null);

        // Land on the current semester when it exists, else the latest one on record.
        const hasCurrent = list.some((s) => s.semester === coursesData.currentSemester);
        setSelectedSemester(
          hasCurrent
            ? coursesData.currentSemester
            : list.filter((s) => s.isRegular).at(-1)?.semester ?? list[0]?.semester ?? null
        );
      }

      if (creditsData.success) {
        setCredits(creditsData.credits || null);
      }
    } catch (error) {
      console.error("Error fetching course structure:", error);
    } finally {
      setLoading(false);
    }
  };

  const query = searchQuery.trim().toLowerCase();
  const searching = query.length > 0;

  // Searching spans the whole structure; otherwise show one semester at a time.
  const visible = useMemo(() => {
    if (searching) {
      return semesters
        .map((sem) => ({
          ...sem,
          courses: sem.courses.filter(
            (c) =>
              c.courseName.toLowerCase().includes(query) ||
              c.courseCode.toLowerCase().includes(query) ||
              c.category.toLowerCase().includes(query)
          ),
        }))
        .filter((sem) => sem.courses.length > 0);
    }
    return semesters.filter((sem) => sem.semester === selectedSemester);
  }, [semesters, searching, query, selectedSemester]);

  const shownCourses = visible.flatMap((s) => s.courses);
  const shownCredits = shownCourses.reduce((sum, c) => sum + c.credits, 0);

  const overall = useMemo(() => {
    const all = semesters.flatMap((s) => s.courses);
    return {
      courses: all.length,
      credits: all.reduce((sum, c) => sum + c.credits, 0),
      labs: all.filter((c) => isLab(c.courseCode)).length,
    };
  }, [semesters]);

  // Category mix for whatever is currently on screen.
  const categoryMix = useMemo(() => {
    const map = new Map<string, { count: number; credits: number }>();
    for (const c of shownCourses) {
      const key = c.category || "Other";
      const entry = map.get(key) || { count: 0, credits: 0 };
      entry.count += 1;
      entry.credits += c.credits;
      map.set(key, entry);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].credits - a[1].credits);
  }, [shownCourses]);

  if (loading) {
    return <CoursesPageSkeleton />;
  }

  const regular = semesters.filter((s) => s.isRegular);
  const extra = semesters.filter((s) => !s.isRegular);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={BookOpen}
        title="Course Structure"
        subtitle={`${semesters.length} semesters • ${overall.courses} courses • ${overall.credits} credits`}
      >
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search code, name or category..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 bg-foreground/[0.05] border-border/60 focus:border-primary"
          />
        </div>
      </PageHeader>

      {/* Overview tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile icon={Library} label="Total courses" value={overall.courses} />
        <StatTile icon={Award} label="Total credits" value={overall.credits} accent />
        <StatTile icon={FlaskConical} label="Lab courses" value={overall.labs} />
        <StatTile
          icon={GraduationCap}
          label="Current semester"
          value={currentSemester ?? "--"}
          accent
        />
      </div>

      {/* Credit Summary */}
      {credits && credits.rows.length > 0 && <CreditsTable credits={credits} />}

      {/* Semester selector */}
      {!searching && (
        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap">
            {regular.map((sem) => (
              <SemesterPill
                key={sem.semester}
                label={`Sem ${sem.semester}`}
                sub={`${sem.totalCredits} cr`}
                active={selectedSemester === sem.semester}
                isCurrent={sem.semester === currentSemester}
                onClick={() => setSelectedSemester(sem.semester)}
              />
            ))}
          </div>
          {extra.length > 0 && (
            <div className="flex gap-2 flex-wrap items-center">
              <span className="text-xs text-muted-foreground/70 mr-1">Other registrations:</span>
              {extra.map((sem) => (
                <SemesterPill
                  key={sem.semester}
                  label={`Code ${sem.semester}`}
                  sub={`${sem.courses.length} courses`}
                  active={selectedSemester === sem.semester}
                  isCurrent={false}
                  onClick={() => setSelectedSemester(sem.semester)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Category mix for the current view */}
      {categoryMix.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categoryMix.map(([code, stat]) => (
            <span
              key={code}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs border",
                CATEGORY_STYLES[code] || "bg-foreground/[0.05] text-foreground/80 border-border/60"
              )}
            >
              {CATEGORY_LABELS[code] || code} · {stat.count} · {stat.credits} cr
            </span>
          ))}
        </div>
      )}

      {/* Course tables */}
      {visible.length === 0 ? (
        <div className="glass p-12 text-center">
          <GraduationCap className="h-14 w-14 mx-auto mb-4 text-muted-foreground/60" />
          <h3 className="text-lg font-semibold text-foreground mb-1">No courses found</h3>
          <p className="text-muted-foreground text-sm">
            {searching ? `Nothing matches "${searchQuery}".` : "This semester has no registered courses."}
          </p>
        </div>
      ) : (
        visible.map((sem) => (
          <motion.div
            key={sem.semester}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-border/60">
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-gitamrepo-blue" />
                {sem.isRegular ? `Semester ${sem.semester}` : `Registration code ${sem.semester}`}
                {sem.semester === currentSemester && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wide bg-gitamrepo-blue/20 text-gitamrepo-blue">
                    Current
                  </span>
                )}
              </h3>
              <p className="text-xs text-muted-foreground">
                {sem.courses.length} courses • {sem.courses.reduce((s, c) => s + c.credits, 0)} credits
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border/60 bg-white/[0.02]">
                    <th className="text-left font-medium text-muted-foreground py-2.5 px-5 whitespace-nowrap">Code</th>
                    <th className="text-left font-medium text-muted-foreground py-2.5 px-3">Course</th>
                    <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Category</th>
                    <th className="text-left font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Type</th>
                    <th className="text-center font-medium text-muted-foreground py-2.5 px-3 whitespace-nowrap">Section</th>
                    <th className="text-center font-medium text-muted-foreground py-2.5 px-5 whitespace-nowrap">Credits</th>
                  </tr>
                </thead>
                <tbody>
                  {sem.courses.map((course) => (
                    <tr
                      key={`${sem.semester}-${course.courseCode}`}
                      className="border-b border-border/40 last:border-0 hover:bg-foreground/[0.05] transition-colors"
                    >
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span
                          className={cn(
                            "font-mono text-xs px-2 py-1 rounded",
                            isLab(course.courseCode)
                              ? "bg-purple-500/15 text-purple-300"
                              : "bg-gitamrepo-blue/15 text-gitamrepo-blue"
                          )}
                        >
                          {course.courseCode}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-foreground">
                        {course.courseName || "--"}
                        {course.audit === "Yes" && (
                          <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground/70">
                            audit
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[11px] border",
                            CATEGORY_STYLES[course.category] ||
                              "bg-foreground/[0.05] text-foreground/80 border-border/60"
                          )}
                          title={CATEGORY_LABELS[course.category] || course.category}
                        >
                          {course.category || "--"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-foreground/80 whitespace-nowrap">
                        {TYPE_LABELS[course.courseType] || course.courseType || "--"}
                      </td>
                      <td className="py-3 px-3 text-center text-muted-foreground">
                        {course.section && course.section !== "-" ? course.section : "--"}
                      </td>
                      <td className="py-3 px-5 text-center font-semibold text-foreground tnum">
                        {course.credits}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        ))
      )}

      {searching && shownCourses.length > 0 && (
        <p className="text-xs text-muted-foreground/70 text-center">
          {shownCourses.length} matching courses • {shownCredits} credits
        </p>
      )}
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | string;
  accent?: boolean;
}) {
  return (
    <div className="glass p-4">
      <div className="flex items-center gap-2 text-muted-foreground text-xs mb-2">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div className={cn("text-2xl font-semibold tracking-tight", accent ? "text-gitamrepo-blue" : "text-foreground")}>
        {value}
      </div>
    </div>
  );
}

function SemesterPill({
  label,
  sub,
  active,
  isCurrent,
  onClick,
}: {
  label: string;
  sub: string;
  active: boolean;
  isCurrent: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-3 py-2 rounded-lg border text-left transition-colors",
        active
          ? "bg-gitamrepo-blue text-black border-gitamrepo-blue"
          : "bg-foreground/[0.05] text-foreground/80 border-border/60 hover:bg-foreground/[0.09]",
        !active && isCurrent && "ring-1 ring-gitamrepo-blue/50"
      )}
    >
      <div className="text-sm font-medium leading-tight">{label}</div>
      <div className={cn("text-[11px]", active ? "text-black/70" : "text-muted-foreground/70")}>{sub}</div>
    </button>
  );
}

// Credits summary matrix from GetCreditsDataSP
function CreditsTable({ credits }: { credits: Credits }) {
  // The API marks shortfalls red and surpluses green; mirror that in the cell text.
  const colorClass = (color: string) =>
    color === "red" ? "text-red-400" : color === "green" ? "text-green-400" : "text-foreground";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Layers className="h-5 w-5 text-gitamrepo-blue" />
          Credit Summary
        </h3>
        {credits.student && (
          <p className="text-xs text-muted-foreground">
            {credits.student.batch}
            {credits.student.branchCode ? ` • ${credits.student.branchCode}` : ""}
            {credits.student.semester ? ` • Semester ${credits.student.semester}` : ""}
          </p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border/60">
              <th className="text-left font-medium text-muted-foreground py-2 pr-4 whitespace-nowrap">
                Category
              </th>
              {credits.columns.map((col) => (
                <th
                  key={col}
                  className="text-center font-medium text-muted-foreground py-2 px-3 whitespace-nowrap"
                >
                  {col}
                </th>
              ))}
              <th className="text-center font-semibold text-gitamrepo-blue py-2 pl-3 whitespace-nowrap">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {credits.rows.map((row) => (
              <tr
                key={row.label}
                className="border-b border-border/40 last:border-0 hover:bg-foreground/[0.05] transition-colors"
              >
                <td className="text-left text-foreground/80 py-2.5 pr-4 whitespace-nowrap">{row.label}</td>
                {credits.columns.map((col) => (
                  <td
                    key={col}
                    className={cn(
                      "text-center py-2.5 px-3 tnum",
                      colorClass(row.colors[col] || "")
                    )}
                  >
                    {row.values[col]}
                  </td>
                ))}
                <td
                  className={cn(
                    "text-center py-2.5 pl-3 font-semibold tnum",
                    row.totalColor ? colorClass(row.totalColor) : "text-gitamrepo-blue"
                  )}
                >
                  {row.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground/70">
        UC · Universal Core &nbsp;|&nbsp; FC · Foundation Core &nbsp;|&nbsp; PC · Program Core
        &nbsp;|&nbsp; PE · Program Elective &nbsp;|&nbsp; OE · Open Elective
      </p>
    </motion.div>
  );
}
