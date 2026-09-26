"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TrendingUp, Award, Layers, AlertTriangle } from "lucide-react";
import { AttendanceCard } from "@/components/dashboard/cards/attendance-card";
import { ResultsCard } from "@/components/dashboard/cards/results-card";
import { QuickActionsCard } from "@/components/dashboard/cards/quick-actions-card";
import { StatTile } from "@/components/dashboard/page-kit";

interface QuickStats {
  cgpa: string;
  sgpa: string;
  credits: string;
  backlogs: number | null;
}

const EMPTY_STATS: QuickStats = { cgpa: "--", sgpa: "--", credits: "--", backlogs: null };

export default function DashboardPage() {
  const router = useRouter();
  const [greeting, setGreeting] = useState("");
  const [studentName, setStudentName] = useState<string>("");
  const [subtitle, setSubtitle] = useState<string>("");
  const [stats, setStats] = useState<QuickStats>(EMPTY_STATS);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 17) setGreeting("Good afternoon");
    else setGreeting("Good evening");

    const userEmail = localStorage.getItem("userEmail");
    if (userEmail) {
      fetch("/api/student/rate-limit", {
        method: "GET",
        headers: { "x-user-email": userEmail },
      })
        .then((res) => res.json())
        .then((data) => {
          if (!data.allowed) router.push("/rate-limit");
        })
        .catch((err) => console.error("[Dashboard] Rate limit check failed:", err));
    }

    loadFromCache();
    fetchProfile();
    fetchResults();
  }, []);

  const applyProfile = (profile: { name?: string; branch?: string; semester?: number | string }) => {
    if (profile.name) {
      setStudentName(
        profile.name.replace(
          /\S+/g,
          (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
        )
      );
    }
    const parts = [profile.branch, profile.semester ? `Semester ${profile.semester}` : null].filter(
      Boolean
    );
    if (parts.length) setSubtitle(parts.join(" · "));
  };

  // Paint instantly from the last response, then refresh in the background.
  const loadFromCache = () => {
    try {
      const cachedProfile = localStorage.getItem("glearn__api_student_profile");
      if (cachedProfile) {
        const { data } = JSON.parse(cachedProfile);
        if (data?.profile) applyProfile(data.profile);
      }

      const cachedResults = localStorage.getItem("glearn__api_student_results");
      if (cachedResults) {
        const { data } = JSON.parse(cachedResults);
        setStats(readResults(data));
      }
    } catch {
      console.log("[Dashboard] No usable cache");
    }
  };

  const fetchProfile = async () => {
    try {
      const response = await fetch("/api/v2/student/profile");
      const data = await response.json();
      if (data.success && data.profile) {
        applyProfile(data.profile);
        localStorage.setItem(
          "glearn__api_student_profile",
          JSON.stringify({ data, timestamp: Date.now() })
        );
      }
    } catch {
      console.log("[Dashboard] Profile fetch failed");
    }
  };

  const fetchResults = async () => {
    try {
      const response = await fetch("/api/v2/student/results");
      const data = await response.json();
      if (data.success) {
        setStats(readResults(data));
        localStorage.setItem(
          "glearn__api_student_results",
          JSON.stringify({ data, timestamp: Date.now() })
        );
      }
    } catch {
      console.log("[Dashboard] Results fetch failed");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Greeting */}
      <div className="rise-in" style={{ "--stagger-index": 0 } as React.CSSProperties}>
        <p className="text-sm text-muted-foreground">{greeting}</p>
        <h2 className="text-3xl lg:text-4xl font-semibold tracking-tight mt-0.5">
          <span className="text-gradient">{studentName || "Student"}</span>
        </h2>
        {subtitle && <p className="text-sm text-muted-foreground mt-1.5">{subtitle}</p>}
      </div>

      {/* Headline numbers - CGPA leads as the hero */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile icon={Award} label="CGPA" value={stats.cgpa} hint="Out of 10" featured index={1} />
        <StatTile
          icon={TrendingUp}
          label="Latest SGPA"
          value={stats.sgpa}
          hint="Latest available semester"
          index={2}
        />
        <StatTile icon={Layers} label="Credits" value={stats.credits} hint="Cumulative" index={3} />
        <StatTile
          icon={AlertTriangle}
          label="Backlogs"
          value={stats.backlogs === null ? "--" : stats.backlogs}
          tone={stats.backlogs ? "critical" : "good"}
          hint={stats.backlogs ? "Needs clearing" : "All clear"}
          index={4}
        />
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          <div className="rise-in" style={{ "--stagger-index": 5 } as React.CSSProperties}>
            <ResultsCard />
          </div>
          <div className="rise-in" style={{ "--stagger-index": 7 } as React.CSSProperties}>
            <AttendanceCard />
          </div>
        </div>

        <div className="rise-in" style={{ "--stagger-index": 6 } as React.CSSProperties}>
          <QuickActionsCard />
        </div>
      </div>
    </div>
  );
}

/** Pull the dashboard tiles out of a /api/v2/student/results payload. */
function readResults(data: {
  latestCgpa?: string;
  latestSgpa?: string | null;
  totalCredits?: string;
  backlogs?: unknown[];
  semesters?: Array<{ performance?: { sgpa?: string } }>;
}): QuickStats {
  const cgpa = parseFloat(data.latestCgpa ?? "");

  // Server-normalized newest available SGPA. For payloads cached before the
  // server sent latestSgpa, walk back the same rule locally (newest semester
  // whose SGPA parses to a real graded value) so a stale cache still falls
  // back correctly until the next fetch refreshes it.
  let sgpa: number | null = parseFloat(data.latestSgpa ?? "");
  if (!Number.isFinite(sgpa) || sgpa <= 0) {
    sgpa = null;
    const semesters = [...(data.semesters ?? [])].reverse();
    for (const sem of semesters) {
      const n = parseFloat(sem.performance?.sgpa ?? "");
      if (Number.isFinite(n) && n > 0) {
        sgpa = n;
        break;
      }
    }
  }

  return {
    cgpa: Number.isFinite(cgpa) ? cgpa.toFixed(2) : "--",
    sgpa: sgpa !== null ? sgpa.toFixed(2) : "--",
    credits: data.totalCredits ?? "--",
    backlogs: Array.isArray(data.backlogs) ? data.backlogs.length : null,
  };
}
