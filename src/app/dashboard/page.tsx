"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import gsap from "gsap";
import {
  Calendar,
  TrendingUp,
  Clock,
  Award,
  Loader2,
} from "lucide-react";
import { AttendanceCard } from "@/components/dashboard/cards/attendance-card";
import { TimetableCard } from "@/components/dashboard/cards/timetable-card";
import { ResultsCard } from "@/components/dashboard/cards/results-card";
import { QuickActionsCard } from "@/components/dashboard/cards/quick-actions-card";
import { NotificationsCard } from "@/components/dashboard/cards/notifications-card";
import { cn } from "@/lib/utils";

interface QuickStats {
  attendance: string;
  cgpa: string;
  sgpa: string;
  classesToday: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [greeting, setGreeting] = useState("");
  const [studentName, setStudentName] = useState<string>("");
  const [stats, setStats] = useState<QuickStats>({
    attendance: "--",
    cgpa: "--",
    sgpa: "--",
    classesToday: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 17) setGreeting("Good afternoon");
    else setGreeting("Good evening");

    // Check rate limit first
    const userEmail = localStorage.getItem("userEmail");
    if (userEmail) {
      fetch("/api/student/rate-limit", {
        method: "GET",
        headers: { "x-user-email": userEmail },
      })
        .then(res => res.json())
        .then(data => {
          if (!data.allowed) {
            // Redirect to rate limit page
            router.push("/rate-limit");
            return;
          }
        })
        .catch(err => console.error("[Dashboard] Rate limit check failed:", err));
    }

    // Try loading name from cache first
    try {
      const cachedProfile = localStorage.getItem("glearn__api_student_profile");
      if (cachedProfile) {
        const { data } = JSON.parse(cachedProfile);
        if (data?.profile?.name) {
          const fullName = data.profile.name.charAt(0).toUpperCase() + data.profile.name.slice(1).toLowerCase();
          setStudentName(fullName);
        }
      }
    } catch (e) {
      console.log("[Dashboard] No cached profile");
    }

    // Fetch profile to get name
    fetch("/api/v2/student/profile")
      .then(res => res.json())
      .then(data => {
        if (data.success && data.profile?.name) {
          const fullName = data.profile.name.charAt(0).toUpperCase() + data.profile.name.slice(1).toLowerCase();
          setStudentName(fullName);
          localStorage.setItem("glearn__api_student_profile", JSON.stringify({ data, timestamp: Date.now() }));
        }
      })
      .catch(() => console.log("[Dashboard] Profile fetch failed"));

    // Try loading from cache first for instant display
    loadFromCache();
    
    // Then fetch fresh data in parallel
    fetchQuickStats();
  }, []);

  // Load data from localStorage cache instantly
  const loadFromCache = () => {
    try {
      const cached = localStorage.getItem("glearn__api_student_attendance");
      const cachedResults = localStorage.getItem("glearn__api_student_results");
      const cachedTimetable = localStorage.getItem("glearn__api_student_timetable");
      
      if (cached || cachedResults || cachedTimetable) {
        const newStats: QuickStats = { ...stats };
        
        if (cached) {
          const { data } = JSON.parse(cached);
          if (data?.overall) newStats.attendance = `${data.overall.toFixed(2)}%`;
        }
        
        if (cachedResults) {
          const { data } = JSON.parse(cachedResults);
          if (data?.cgpa) newStats.cgpa = data.cgpa.toFixed(2);
          if (data?.sgpaHistory?.length > 0) {
            newStats.sgpa = data.sgpaHistory[data.sgpaHistory.length - 1].sgpa.toFixed(2);
          }
        }
        
        if (cachedTimetable) {
          const { data } = JSON.parse(cachedTimetable);
          if (data?.weeklySchedule) {
            const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
            const today = days[new Date().getDay()];
            newStats.classesToday = data.weeklySchedule[today]?.length || 0;
          }
        }
        
        setStats(newStats);
        setStatsLoading(false);
        console.log("[Dashboard] Loaded from cache instantly");
      }
    } catch (e) {
      console.log("[Dashboard] No cache available");
    }
  };

  const fetchQuickStats = async () => {
    try {
      console.log("[Dashboard] Fetching data via v2 API (Mobile API)...");
      const start = Date.now();
      
      // Start both fetches in parallel - v2 API is fast (~500ms)
      const dashboardPromise = fetch("/api/v2/student/dashboard");
      const resultsPromise = fetch("/api/v2/student/results");
      
      // Wait for the fast v2 API first and update UI immediately
      const dashboardRes = await dashboardPromise;
      const dashboardData = await dashboardRes.json();
      
      console.log(`[Dashboard] v2 API fetch completed in ${Date.now() - start}ms (server: ${dashboardData.serverElapsed})`);

      const newStats: QuickStats = {
        attendance: "--",
        cgpa: stats.cgpa, // Keep cached CGPA while waiting
        sgpa: stats.sgpa, // Keep cached SGPA while waiting
        classesToday: 0,
      };

      // Parse quick stats from v2 response
      if (dashboardData.success) {
        // Attendance
        if (dashboardData.quickStats?.attendance) {
          newStats.attendance = `${dashboardData.quickStats.attendance.toFixed(2)}%`;
        }
        
        // Classes today
        newStats.classesToday = dashboardData.quickStats?.classesToday || dashboardData.todayClasses?.length || 0;
        
        // Cache the data for individual components
        if (dashboardData.attendanceBreakdown) {
          localStorage.setItem("glearn__api_student_attendance", JSON.stringify({ 
            data: { 
              success: true, 
              overall: dashboardData.quickStats?.attendance,
              records: dashboardData.attendanceBreakdown,
              today: dashboardData.todayAttendance
            }, 
            timestamp: Date.now() 
          }));
        }
        
        if (dashboardData.todayClasses) {
          const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          const today = days[new Date().getDay()];
          localStorage.setItem("glearn__api_student_timetable", JSON.stringify({ 
            data: { 
              success: true, 
              todaySchedule: dashboardData.todayClasses,
              weeklySchedule: { [today]: dashboardData.todayClasses }
            }, 
            timestamp: Date.now() 
          }));
        }
      }
      
      // Update UI immediately with fast data (attendance, classes)
      setStats(newStats);
      setStatsLoading(false);
      console.log("[Dashboard] Fast data displayed, waiting for results...");
      
      // Now wait for v2 results API
      try {
        const resultsRes = await resultsPromise;
        const resultsData = await resultsRes.json();
        console.log(`[Dashboard] Results (v2 API) completed in ${Date.now() - start}ms`);
        
        if (resultsData.success) {
          // Get latest SGPA from semesters array
          const latestSemester = resultsData.semesters?.[resultsData.semesters.length - 1];
          setStats(prev => ({
            ...prev,
            cgpa: resultsData.latestCgpa ? parseFloat(resultsData.latestCgpa).toFixed(2) : prev.cgpa,
            sgpa: latestSemester?.performance?.sgpa 
              ? parseFloat(latestSemester.performance.sgpa).toFixed(2)
              : prev.sgpa,
          }));
          localStorage.setItem("glearn__api_student_results", JSON.stringify({ data: resultsData, timestamp: Date.now() }));
        }
      } catch (e) {
        console.log("[Dashboard] Results fetch failed, using cache if available");
      }
    } catch (error) {
      console.error("Error fetching quick stats:", error);
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".dashboard-card",
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.5,
          stagger: 0.1,
          ease: "power2.out",
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="space-y-6">
      {/* Welcome Section */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-2xl lg:text-3xl font-bold text-white">
          <span className="text-gradient">{studentName || ""}</span>! 👋
        </h1>
        <p className="text-gray-400 mt-1">
          Here's what's happening with his academics today.
        </p>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            title: "Attendance",
            value: stats.attendance,
            icon: Calendar,
            color: "text-orange-500",
            bgColor: "bg-orange-500/10",
          },
          {
            title: "CGPA",
            value: stats.cgpa,
            icon: TrendingUp,
            color: "text-green-500",
            bgColor: "bg-green-500/10",
          },
          {
            title: "SGPA",
            value: stats.sgpa,
            icon: Award,
            color: "text-chitti-yellow",
            bgColor: "bg-chitti-yellow/10",
          },
          {
            title: "Today",
            value: stats.classesToday.toString(),
            icon: Clock,
            color: "text-blue-500",
            bgColor: "bg-blue-500/10",
          },
        ].map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className="dashboard-card glass rounded-xl p-3 sm:p-4 hover:bg-white/10 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className={cn("p-1.5 sm:p-2 rounded-lg", stat.bgColor)}>
                <stat.icon className={cn("w-4 h-4 sm:w-5 sm:h-5", stat.color)} />
              </div>
              {statsLoading && (
                <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 animate-spin text-gray-400" />
              )}
            </div>
            <div className="mt-2 sm:mt-3">
              <p className="text-xl sm:text-2xl font-bold text-white dark:text-white light:text-gray-900">{stat.value}</p>
              <p className="text-xs sm:text-sm text-gray-400">{stat.title}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Left Column - 2/3 */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          {/* Today's Timetable */}
          <div className="dashboard-card">
            <TimetableCard />
          </div>

          {/* Attendance Overview */}
          <div className="dashboard-card">
            <AttendanceCard />
          </div>
        </div>

        {/* Right Column - 1/3 */}
        <div className="space-y-4 sm:space-y-6">
          {/* Quick Actions */}
          <div className="dashboard-card">
            <QuickActionsCard />
          </div>

          {/* Results Summary */}
          <div className="dashboard-card">
            <ResultsCard />
          </div>

          {/* Notifications */}
          <div className="dashboard-card">
            <NotificationsCard />
          </div>
        </div>
      </div>
    </div>
  );
}
