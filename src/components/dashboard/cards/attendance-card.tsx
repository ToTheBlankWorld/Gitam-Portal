"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Calendar,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn, getAttendanceColor, getAttendanceProgressColor } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

interface AttendanceRecord {
  code: string;
  name: string;
  percentage: number;
}

function AttendanceCardSkeleton() {
  return (
    <div className="glass rounded-xl p-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <SkeletonBox width={40} height={40} rounded="lg" />
          <div className="space-y-2">
            <SkeletonBox width={140} height={18} rounded="sm" />
            <SkeletonBox width={100} height={14} rounded="sm" />
          </div>
        </div>
        <SkeletonBox width={70} height={32} rounded="md" />
      </div>

      {/* Overall attendance skeleton */}
      <div className="mb-6 p-4 rounded-lg bg-white/5 border border-white/10">
        <div className="flex items-center justify-between mb-3">
          <SkeletonBox width={120} height={14} rounded="sm" />
          <SkeletonBox width={60} height={28} rounded="md" />
        </div>
        <SkeletonBox width="100%" height={8} rounded="full" />
        <div className="flex items-center gap-2 mt-3">
          <SkeletonBox width={16} height={16} rounded="full" />
          <SkeletonBox width={150} height={14} rounded="sm" />
        </div>
      </div>

      {/* Course list skeleton */}
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex-1 space-y-1">
                <SkeletonBox width="70%" height={14} rounded="sm" />
                <SkeletonBox width="30%" height={12} rounded="sm" />
              </div>
              <SkeletonBox width={48} height={16} rounded="sm" className="ml-4" />
            </div>
            <SkeletonBox width="100%" height={6} rounded="full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AttendanceCard() {
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
  const [overallAttendance, setOverallAttendance] = useState(0);

  useEffect(() => {
    fetchAttendance();
  }, []);

  const fetchAttendance = async () => {
    try {
      const response = await fetch("/api/v2/student/attendance");
      const data = await response.json();
      
      if (data.success) {
        setAttendanceData(data.records.map((r: { courseCode: string; courseName: string; percentage: number }) => ({
          code: r.courseCode,
          name: r.courseName,
          percentage: r.percentage,
        })));
        setOverallAttendance(data.overall || 0);
      }
    } catch (error) {
      console.error("Error fetching attendance:", error);
    } finally {
      setLoading(false);
    }
  };

  const displayedCourses = showAll ? attendanceData : attendanceData.slice(0, 3);

  if (loading) {
    return <AttendanceCardSkeleton />;
  }

  return (
    <div className="glass rounded-xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <Calendar className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="font-semibold text-white dark:text-white light:text-gray-900">Attendance Overview</h3>
            <p className="text-sm text-gray-400">Track your attendance</p>
          </div>
        </div>
        <Link href="/dashboard/attendance">
          <Button variant="ghost" size="sm" className="text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900">
            View All
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
      </div>

      {/* Overall Attendance */}
      <div className="mb-6 p-4 rounded-lg bg-white/5 border border-white/10">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-gray-400">Overall Attendance</span>
          <span className={cn("text-2xl font-bold", getAttendanceColor(overallAttendance))}>
            {overallAttendance > 0 ? `${overallAttendance.toFixed(1)}%` : "--"}
          </span>
        </div>
        <Progress
          value={overallAttendance}
          className="h-2"
          indicatorClassName={getAttendanceProgressColor(overallAttendance)}
        />
        <div className="flex items-center gap-2 mt-3">
          {overallAttendance < 75 ? (
            <>
              <AlertTriangle className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-orange-400">
                Below 75% requirement
              </span>
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 text-green-500" />
              <span className="text-sm text-green-400">
                Above minimum requirement
              </span>
            </>
          )}
        </div>
      </div>

      {/* Course-wise Attendance */}
      <div className="space-y-4">
        {displayedCourses.length > 0 ? (
          displayedCourses.map((course, index) => (
            <motion.div
              key={course.code}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="group"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white dark:text-white light:text-gray-900 truncate">
                    {course.name}
                  </p>
                  <p className="text-xs text-gray-500">{course.code}</p>
                </div>
                <span
                  className={cn(
                    "text-sm font-semibold min-w-[48px] text-right ml-4",
                    getAttendanceColor(course.percentage)
                  )}
                >
                  {course.percentage.toFixed(1)}%
                </span>
              </div>
              <Progress
                value={course.percentage}
                className="h-1.5"
                indicatorClassName={getAttendanceProgressColor(course.percentage)}
              />
            </motion.div>
          ))
        ) : (
          <p className="text-sm text-gray-400 text-center py-4">No attendance data available</p>
        )}
      </div>

      {/* Show More/Less */}
      {attendanceData.length > 3 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="w-full mt-4 text-center text-sm text-blue-400 hover:text-blue-300 transition-colors"
        >
          {showAll ? "Show Less" : `Show ${attendanceData.length - 3} More Courses`}
        </button>
      )}
    </div>
  );
}
