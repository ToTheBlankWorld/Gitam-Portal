"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import gsap from "gsap";
import {
  Calendar,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Target,
  ChevronDown,
  Filter,
  RefreshCw,
  Calculator,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  cn,
  getAttendanceColor,
  getAttendanceProgressColor,
} from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function AttendancePageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox width={200} height={28} rounded="md" />
          <SkeletonBox width={300} height={16} rounded="sm" />
        </div>
        <SkeletonBox width={130} height={36} rounded="md" />
      </div>

      {/* Stats cards skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="glass rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <SkeletonBox width={120} height={14} rounded="sm" />
              <SkeletonBox width={20} height={20} rounded="sm" />
            </div>
            <SkeletonBox width={80} height={36} rounded="md" />
            <SkeletonBox width="100%" height={8} rounded="full" />
          </div>
        ))}
      </div>

      {/* Tabs skeleton */}
      <div className="flex gap-2 mb-4">
        {[...Array(3)].map((_, i) => (
          <SkeletonBox key={i} width={100} height={36} rounded="md" />
        ))}
      </div>

      {/* Course list skeleton */}
      <div className="space-y-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="glass rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4 flex-1">
                <SkeletonBox width={48} height={48} rounded="lg" />
                <div className="flex-1 space-y-2">
                  <SkeletonBox width="40%" height={16} rounded="sm" />
                  <SkeletonBox width="25%" height={12} rounded="sm" />
                </div>
              </div>
              <div className="text-right space-y-2">
                <SkeletonBox width={60} height={24} rounded="md" className="ml-auto" />
                <SkeletonBox width={80} height={12} rounded="sm" className="ml-auto" />
              </div>
            </div>
            <div className="mt-4">
              <SkeletonBox width="100%" height={6} rounded="full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface AttendanceRecord {
  code: string;
  name: string;
  total: number;
  present: number;
  absent: number;
  percentage: number;
  isLab?: boolean;
  faculty?: string;
}

interface DailyClassCounts {
  monday: number;
  tuesday: number;
  wednesday: number;
  thursday: number;
  friday: number;
}

export default function AttendancePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [whatIfPresent, setWhatIfPresent] = useState(0);
  const [whatIfAbsent, setWhatIfAbsent] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
  const [overallPercentage, setOverallPercentage] = useState(0);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | "none">("none");
  const [dailyClassCounts, setDailyClassCounts] = useState<DailyClassCounts>({
    monday: 0, tuesday: 0, wednesday: 0, thursday: 0, friday: 0
  });

  useEffect(() => {
    fetchAttendance();
  }, []);

  const fetchAttendance = async () => {
    try {
      const response = await fetch("/api/v2/student/attendance");
      const data = await response.json();
      
      if (data.success) {
        setAttendanceData(data.records.map((r: { courseCode: string; courseName: string; totalClasses: number; present: number; absent: number; percentage: number }) => ({
          code: r.courseCode,
          name: r.courseName,
          total: r.totalClasses,
          present: r.present,
          absent: r.absent,
          percentage: r.percentage,
          isLab: r.courseCode.includes("P") || r.courseName.toLowerCase().includes("lab"),
          faculty: "",
        })));
        setOverallPercentage(data.overall);
        if (data.dailyClassCounts) {
          setDailyClassCounts(data.dailyClassCounts);
        }
      }
    } catch (error) {
      console.error("Error fetching attendance:", error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate totals for the what-if calculator
  const totalClasses = attendanceData.reduce((sum, c) => sum + (c.total || 0), 0);
  const totalPresent = attendanceData.reduce((sum, c) => sum + (c.present || 0), 0);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".attendance-row",
        { opacity: 0, x: -20 },
        { opacity: 1, x: 0, duration: 0.4, stagger: 0.05 }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 2000));
    setIsRefreshing(false);
  };

  const getRiskLevel = (percentage: number) => {
    if (percentage >= 85) return { level: "safe", color: "text-green-500", bg: "bg-green-500/10" };
    if (percentage >= 75) return { level: "good", color: "text-chitti-yellow", bg: "bg-chitti-yellow/10" };
    if (percentage >= 60) return { level: "warning", color: "text-orange-500", bg: "bg-orange-500/10" };
    return { level: "danger", color: "text-red-500", bg: "bg-red-500/10" };
  };

  // Show loading skeleton while fetching
  if (loading) {
    return <AttendancePageSkeleton />;
  }

  // Use demo data if API returns empty
  const displayData = attendanceData.length > 0 ? attendanceData : [
    { code: "CSEN2031", name: "Artificial Intelligence", total: 16, present: 6, absent: 10, percentage: 37.5, isLab: false, faculty: "" },
    { code: "CSEN2071", name: "Cryptography and Network Security", total: 16, present: 11, absent: 5, percentage: 68.75, isLab: false, faculty: "" },
    { code: "CSEN3091", name: "Digital Forensics", total: 14, present: 11, absent: 3, percentage: 78.57, isLab: false, faculty: "" },
    { code: "CSEN4101", name: "Information Security", total: 16, present: 11, absent: 5, percentage: 68.75, isLab: false, faculty: "" },
    { code: "OPTS2001", name: "Production and Operations Management", total: 14, present: 12, absent: 2, percentage: 85.71, isLab: false, faculty: "" },
  ];

  const displayOverall = overallPercentage > 0 ? overallPercentage : 65.65;

  // Sort data based on sortOrder
  const getSortedData = (data: AttendanceRecord[]) => {
    if (sortOrder === "none") return data;
    return [...data].sort((a, b) => 
      sortOrder === "asc" ? a.percentage - b.percentage : b.percentage - a.percentage
    );
  };

  const sortedDisplayData = getSortedData(displayData);

  return (
    <div ref={containerRef} className="space-y-6">
      {/* Demo Mode Notice */}
      {attendanceData.length === 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 text-yellow-400 text-sm">
          ⚠️ Showing demo data. Real-time sync with GITAM may be temporarily unavailable.
        </div>
      )}
      
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white dark:text-white light:text-gray-900">Attendance Tracker</h1>
          <p className="text-gray-400 mt-1">
            Monitor and predict your attendance across all courses
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="border-white/10"
          >
            <RefreshCw
              className={cn("w-4 h-4 mr-2", isRefreshing && "animate-spin")}
            />
            {isRefreshing ? "Syncing..." : "Sync with GITAM"}
          </Button>
        </div>
      </div>

      {/* Overall Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-400">Overall Attendance</span>
            <Calendar className="w-5 h-5 text-chitti-yellow" />
          </div>
          <div className="flex items-end gap-2">
            <span className={cn("text-3xl font-bold", getAttendanceColor(displayOverall))}>
              {displayOverall}%
            </span>
          </div>
          <Progress
            value={displayOverall}
            className="h-2 mt-3"
            indicatorClassName={getAttendanceProgressColor(displayOverall)}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-400">Total Courses</span>
            <Target className="w-5 h-5 text-blue-500" />
          </div>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-bold text-blue-500">
              {displayData.length}
            </span>
            <span className="text-sm text-gray-500 mb-1">courses</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Enrolled in current semester
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-gray-400">Risk Courses</span>
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </div>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-bold text-red-500">
              {displayData.filter((c) => c.percentage < 75).length}
            </span>
            <span className="text-sm text-gray-500 mb-1">courses</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Below 75% minimum requirement
          </p>
        </motion.div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="all" className="w-full">
        <TabsList className="bg-white/5 border border-white/10">
          <TabsTrigger value="all">All Courses</TabsTrigger>
          <TabsTrigger value="risk">At Risk</TabsTrigger>
          <TabsTrigger value="labs">Labs Only</TabsTrigger>
          <TabsTrigger value="calculator">Calculator</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6">
          {/* Sort Controls */}
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-400">{sortedDisplayData.length} courses</p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Sort:</span>
              <Button
                variant={sortOrder === "asc" ? "default" : "outline"}
                size="sm"
                onClick={() => setSortOrder(sortOrder === "asc" ? "none" : "asc")}
                className={cn("text-xs h-7", sortOrder === "asc" && "bg-chitti-yellow text-black")}
              >
                <TrendingUp className="w-3 h-3 mr-1" />
                Low→High
              </Button>
              <Button
                variant={sortOrder === "desc" ? "default" : "outline"}
                size="sm"
                onClick={() => setSortOrder(sortOrder === "desc" ? "none" : "desc")}
                className={cn("text-xs h-7", sortOrder === "desc" && "bg-chitti-yellow text-black")}
              >
                <TrendingDown className="w-3 h-3 mr-1" />
                High→Low
              </Button>
            </div>
          </div>
          
          <div className="space-y-3">
            {sortedDisplayData.map((course, index) => {
              const risk = getRiskLevel(course.percentage);

              return (
                <motion.div
                  key={course.code}
                  className="attendance-row glass rounded-xl p-5 hover:bg-white/10 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                    {/* Course Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "px-2 py-1 text-xs font-medium rounded-full",
                            risk.bg,
                            risk.color
                          )}
                        >
                          {course.code}
                        </span>
                        {course.isLab && (
                          <span className="px-2 py-1 text-xs font-medium bg-blue-500/10 text-blue-400 rounded-full">
                            Lab
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-semibold text-white dark:text-white light:text-gray-900 mt-2">
                        {course.name}
                      </h3>
                      {course.faculty && (
                        <p className="text-sm text-gray-500 dark:text-gray-500 light:text-gray-400\">{course.faculty}</p>
                      )}
                    </div>

                    {/* Percentage */}
                    <div className="flex items-center gap-4">
                      <div className="w-48">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm text-gray-400">Attendance</span>
                          <span
                            className={cn(
                              "text-lg font-bold",
                              getAttendanceColor(course.percentage)
                            )}
                          >
                            {Math.round(course.percentage)}%
                          </span>
                        </div>
                        <Progress
                          value={course.percentage}
                          className="h-2"
                          indicatorClassName={getAttendanceProgressColor(
                            course.percentage
                          )}
                        />
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-3 text-sm text-gray-400">
                      <span className="px-2 py-1 rounded bg-white/5">{course.present}/{course.total}</span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="risk" className="mt-6">
          <div className="space-y-3">
            {displayData
              .filter((c) => c.percentage < 75)
              .sort((a, b) => a.percentage - b.percentage)
              .map((course) => {
                return (
                  <motion.div
                    key={course.code}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="glass rounded-xl p-5 border border-red-500/20"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-semibold text-white dark:text-white light:text-gray-900">
                          {course.name}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-500 light:text-gray-400">
                          {course.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-center">
                          <span
                            className={cn(
                              "text-2xl font-bold",
                              getAttendanceColor(course.percentage)
                            )}
                          >
                            {course.percentage.toFixed(1)}%
                          </span>
                          <p className="text-xs text-gray-500">Current</p>
                        </div>
                        <div className="text-center">
                          <span className="text-2xl font-bold text-orange-500">
                            {(75 - course.percentage).toFixed(1)}%
                          </span>
                          <p className="text-xs text-gray-500">
                            Below Target
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4">
                      <Progress
                        value={course.percentage}
                        className="h-3"
                        indicatorClassName="bg-gradient-to-r from-red-500 to-orange-500"
                      />
                      <div className="flex justify-between mt-1 text-xs text-gray-500">
                        <span>Current: {course.percentage.toFixed(1)}%</span>
                        <span className="text-chitti-yellow">Target: 75%</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
          </div>
        </TabsContent>

        <TabsContent value="labs" className="mt-6">
          <div className="grid md:grid-cols-2 gap-4">
            {displayData
              .filter((c) => c.isLab)
              .map((course) => (
                <motion.div
                  key={course.code}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="glass rounded-xl p-5"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-2 py-1 text-xs font-medium bg-blue-500/10 text-blue-400 rounded-full">
                      {course.code}
                    </span>
                    <span
                      className={cn(
                        "text-lg font-bold",
                        getAttendanceColor(course.percentage)
                      )}
                    >
                      {course.percentage}%
                    </span>
                  </div>
                  <h3 className="font-semibold text-white dark:text-white light:text-gray-900">{course.name}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-500 light:text-gray-400 mt-1">{course.faculty}</p>
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="text-gray-400 dark:text-gray-400 light:text-gray-600">
                      {course.present}/{course.total} classes
                    </span>
                    {course.percentage === 100 && (
                      <span className="text-green-400">Perfect! 🎉</span>
                    )}
                  </div>
                </motion.div>
              ))}
          </div>
        </TabsContent>

        <TabsContent value="calculator" className="mt-6">
          <div className="glass rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <Calculator className="w-6 h-6 text-chitti-yellow" />
              <h3 className="text-xl font-semibold text-white dark:text-white light:text-gray-900\">
                What-If Calculator
              </h3>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Input */}
              <div className="space-y-6">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">
                    If I attend next
                  </label>
                  
                  {/* Day quick-select buttons */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {[
                      { key: "monday", label: "Mon" },
                      { key: "tuesday", label: "Tue" },
                      { key: "wednesday", label: "Wed" },
                      { key: "thursday", label: "Thu" },
                      { key: "friday", label: "Fri" },
                    ].map(({ key, label }) => {
                      const count = dailyClassCounts[key as keyof DailyClassCounts] || 0;
                      return (
                        <button
                          key={key}
                          onClick={() => setWhatIfPresent(prev => prev + count)}
                          className="px-3 py-1.5 text-xs font-medium bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded-xl border border-green-500/20 transition-colors"
                          title={`Add ${count} classes for ${label}`}
                        >
                          {label}[{count}]
                        </button>
                      );
                    })}
                    <button
                      onClick={() => {
                        const weekTotal = Object.values(dailyClassCounts).reduce((a, b) => a + b, 0);
                        setWhatIfPresent(prev => prev + weekTotal);
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-chitti-yellow/10 hover:bg-chitti-yellow/20 text-chitti-yellow rounded-xl border border-chitti-yellow/20 transition-colors"
                      title="Add all classes for the week"
                    >
                      Week[{Object.values(dailyClassCounts).reduce((a, b) => a + b, 0)}]
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min="0"
                      max="60"
                      value={whatIfPresent}
                      onChange={(e) => setWhatIfPresent(Number(e.target.value))}
                      className="flex-1 accent-green-500"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={whatIfPresent}
                      onChange={(e) => setWhatIfPresent(Math.max(0, Number(e.target.value)))}
                      className="w-16 text-center text-xl font-bold text-green-500 bg-green-500/10 border border-green-500/20 rounded-xl py-1"
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    classes consecutively
                  </p>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">
                    And skip
                  </label>
                  
                  {/* Day quick-select buttons for skip */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {[
                      { key: "monday", label: "Mon" },
                      { key: "tuesday", label: "Tue" },
                      { key: "wednesday", label: "Wed" },
                      { key: "thursday", label: "Thu" },
                      { key: "friday", label: "Fri" },
                    ].map(({ key, label }) => {
                      const count = dailyClassCounts[key as keyof DailyClassCounts] || 0;
                      return (
                        <button
                          key={key}
                          onClick={() => setWhatIfAbsent(prev => prev + count)}
                          className="px-3 py-1.5 text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl border border-red-500/20 transition-colors"
                          title={`Add ${count} classes to skip for ${label}`}
                        >
                          {label}[{count}]
                        </button>
                      );
                    })}
                    <button
                      onClick={() => {
                        const weekTotal = Object.values(dailyClassCounts).reduce((a, b) => a + b, 0);
                        setWhatIfAbsent(prev => prev + weekTotal);
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 rounded-xl border border-orange-500/20 transition-colors"
                      title="Add all classes for the week to skip"
                    >
                      Week[{Object.values(dailyClassCounts).reduce((a, b) => a + b, 0)}]
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={whatIfAbsent}
                      onChange={(e) => setWhatIfAbsent(Number(e.target.value))}
                      className="flex-1 accent-red-500"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={whatIfAbsent}
                      onChange={(e) => setWhatIfAbsent(Math.max(0, Number(e.target.value)))}
                      className="w-16 text-center text-xl font-bold text-red-500 bg-red-500/10 border border-red-500/20 rounded-xl py-1"
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">classes</p>
                </div>
                
                {/* Reset button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setWhatIfPresent(0); setWhatIfAbsent(0); }}
                  className="border-white/10 text-gray-400"
                >
                  Reset Calculator
                </Button>
              </div>

              {/* Result */}
              <div className="p-6 bg-white/5 rounded-xl border border-white/10">
                <p className="text-sm text-gray-400 mb-4">
                  Your attendance would become:
                </p>
                {(() => {
                  // Calculate based on current overall percentage
                  // Use actual totals from data, or estimate from percentage
                  const estimatedTotalClasses = totalClasses > 0 ? totalClasses : 100;
                  const estimatedPresent = totalPresent > 0 ? totalPresent : (overallPercentage / 100) * estimatedTotalClasses;
                  
                  const newPresent = estimatedPresent + whatIfPresent;
                  const newTotal = estimatedTotalClasses + whatIfPresent + whatIfAbsent;
                  const newPercentage = newTotal > 0 ? (newPresent / newTotal) * 100 : 0;
                  
                  const percentageChange = newPercentage - overallPercentage;

                  return (
                    <>
                      <div className="flex items-end gap-4 mb-4">
                        <span
                          className={cn(
                            "text-5xl font-bold",
                            getAttendanceColor(newPercentage)
                          )}
                        >
                          {newPercentage.toFixed(2)}%
                        </span>
                        <span className="text-lg text-gray-400 mb-2">
                          ({newPresent}/{newTotal})
                        </span>
                      </div>
                      
                      {/* Change indicator */}
                      {(whatIfPresent > 0 || whatIfAbsent > 0) && (
                        <div className={cn(
                          "text-sm mb-3 flex items-center gap-1",
                          percentageChange >= 0 ? "text-green-400" : "text-red-400"
                        )}>
                          {percentageChange >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                          {percentageChange >= 0 ? "+" : ""}{percentageChange.toFixed(2)}% from current
                        </div>
                      )}
                      
                      <Progress
                        value={newPercentage}
                        className="h-3"
                        indicatorClassName={getAttendanceProgressColor(newPercentage)}
                      />
                      <div className="mt-4 p-3 rounded-xl bg-white/5">
                        {newPercentage >= 75 ? (
                          <p className="text-green-400 text-sm flex items-center gap-2">
                            <TrendingUp className="w-4 h-4" />
                            You&apos;ll be above 75% requirement!
                          </p>
                        ) : (
                          <p className="text-orange-400 text-sm flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4" />
                            Still below 75%. Need {Math.ceil((0.75 * newTotal - newPresent) / 0.25)} more classes.
                          </p>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
