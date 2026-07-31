"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import gsap from "gsap";
import { TrendingUp, Award, Layers, AlertTriangle, Loader2 } from "lucide-react";
import { AttendanceCard } from "@/components/dashboard/cards/attendance-card";
import { ResultsCard } from "@/components/dashboard/cards/results-card";
import { QuickActionsCard } from "@/components/dashboard/cards/quick-actions-card";
import { cn } from "@/lib/utils";

interface QuickStats {
  cgpa: string;
  sgpa: string;
  credits: string;
  backlogs: number | null;
}

const EMPTY_STATS: QuickStats = { cgpa: "--", sgpa: "--", credits: "--", backlogs: null };

export default function DashboardPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [greeting, setGreeting] = useState("");
  const [studentName, setStudentName] = useState<string>("");
  const [subtitle, setSubtitle] = useState<string>("");
  const [stats, setStats] = useState<QuickStats>(EMPTY_STATS);
  const [statsLoading, setStatsLoading] = useState(true);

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
      setStudentName(profile.name.charAt(0).toUpperCase() + profile.name.slice(1).toLowerCase());
    }
    const parts = [profile.branch, profile.semester ? `Semester ${profile.semester}` : null].filter(
      Boolean
    );
    if (parts.length) setSubtitle(parts.join(" • "));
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
        setStatsLoading(false);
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
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".dashboard-card",
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, stagger: 0.1, ease: "power2.out" }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const tiles = [
    { title: "CGPA", value: stats.cgpa, icon: Award, color: "text-emerald-400", bgColor: "bg-emerald-500/10" },
    { title: "Latest SGPA", value: stats.sgpa, icon: TrendingUp, color: "text-blue-400", bgColor: "bg-blue-500/10" },
    { title: "Credits", value: stats.credits, icon: Layers, color: "text-violet-400", bgColor: "bg-violet-500/10" },
    {
      title: "Backlogs",
      value: stats.backlogs === null ? "--" : String(stats.backlogs),
      icon: AlertTriangle,
      color: stats.backlogs ? "text-red-400" : "text-gray-400",
      bgColor: stats.backlogs ? "bg-red-500/10" : "bg-white/5",
    },
  ];

  return (
    <div ref={containerRef} className="space-y-6 pb-10">
      {/* Welcome */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
        <p className="text-sm text-gray-400">{greeting}</p>
        <h1 className="text-2xl lg:text-3xl font-bold text-white dark:text-white light:text-gray-900">
          <span className="text-gradient">{studentName || "Student"}</span> 👋
        </h1>
        <p className="text-gray-400 mt-1 text-sm">
          {subtitle || "Here is where your academics stand today."}
        </p>
      </motion.div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {tiles.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.06 }}
            className="dashboard-card glass rounded-xl p-4 hover:bg-white/10 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className={cn("p-2 rounded-lg", stat.bgColor)}>
                <stat.icon className={cn("w-4 h-4 sm:w-5 sm:h-5", stat.color)} />
              </div>
              {statsLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-500" />}
            </div>
            <div className="mt-3">
              <p className="text-xl sm:text-2xl font-bold tabular-nums text-white dark:text-white light:text-gray-900">
                {stat.value}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{stat.title}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          <div className="dashboard-card">
            <ResultsCard />
          </div>
          <div className="dashboard-card">
            <AttendanceCard />
          </div>
        </div>

        <div className="space-y-4 sm:space-y-6">
          <div className="dashboard-card">
            <QuickActionsCard />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Pull the dashboard tiles out of a /api/v2/student/results payload. */
function readResults(data: {
  latestCgpa?: string;
  totalCredits?: string;
  backlogs?: unknown[];
  semesters?: Array<{ performance?: { sgpa?: string } }>;
}): QuickStats {
  const latest = data.semesters?.[data.semesters.length - 1];
  const sgpa = parseFloat(latest?.performance?.sgpa ?? "");
  const cgpa = parseFloat(data.latestCgpa ?? "");

  return {
    cgpa: Number.isFinite(cgpa) ? cgpa.toFixed(2) : "--",
    sgpa: Number.isFinite(sgpa) ? sgpa.toFixed(2) : "--",
    credits: data.totalCredits ?? "--",
    backlogs: Array.isArray(data.backlogs) ? data.backlogs.length : null,
  };
}
