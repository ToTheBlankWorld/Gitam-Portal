"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CalendarCheck,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, getAttendanceColor, getAttendanceProgressColor } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

const MIN_REQUIRED = 75;

interface AttendanceRecord {
  code: string;
  name: string;
  percentage: number;
}

function AttendanceCardSkeleton() {
  return (
    <div className="glass rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <SkeletonBox width={40} height={40} rounded="lg" />
          <div className="space-y-2">
            <SkeletonBox width={140} height={16} rounded="sm" />
            <SkeletonBox width={100} height={12} rounded="sm" />
          </div>
        </div>
        <SkeletonBox width={70} height={32} rounded="md" />
      </div>

      <div className="mb-6 p-4 rounded-lg bg-white/5">
        <div className="flex items-center justify-between mb-3">
          <SkeletonBox width={120} height={12} rounded="sm" />
          <SkeletonBox width={70} height={26} rounded="md" />
        </div>
        <SkeletonBox width="100%" height={6} rounded="full" />
      </div>

      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="flex items-center justify-between">
              <SkeletonBox width="55%" height={14} rounded="sm" />
              <SkeletonBox width={48} height={14} rounded="sm" />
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
  const [unavailable, setUnavailable] = useState(false);
  const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
  const [overall, setOverall] = useState(0);

  useEffect(() => {
    fetchAttendance();
  }, []);

  const fetchAttendance = async () => {
    try {
      const response = await fetch("/api/v2/student/attendance");
      const data = await response.json();

      if (!data.success) {
        setUnavailable(true);
        return;
      }

      setAttendanceData(
        (data.records ?? []).map(
          (r: { courseCode: string; courseName: string; percentage: number }) => ({
            code: r.courseCode,
            name: r.courseName,
            percentage: r.percentage,
          })
        )
      );
      setOverall(data.overall || 0);
    } catch (error) {
      console.error("Error fetching attendance:", error);
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <AttendanceCardSkeleton />;

  const header = (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-blue-500/10 rounded-lg">
          <CalendarCheck className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h3 className="font-semibold text-white dark:text-white light:text-gray-900">
            Attendance
          </h3>
          <p className="text-xs text-gray-400">{MIN_REQUIRED}% required to sit exams</p>
        </div>
      </div>
      <Link href="/dashboard/attendance">
        <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
          View
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </Link>
    </div>
  );

  // No invented percentages: say the feed is gone rather than render a 0%.
  if (unavailable || attendanceData.length === 0) {
    return (
      <div className="glass rounded-xl p-6">
        {header}
        <div className="rounded-lg bg-white/5 p-6 flex flex-col items-center text-center gap-2">
          <div className="p-2.5 rounded-full bg-blue-500/10">
            <Clock className="w-5 h-5 text-blue-400" />
          </div>
          <p className="text-sm font-medium text-white dark:text-white light:text-gray-900">
            Coming soon
          </p>
        </div>
      </div>
    );
  }

  const displayed = showAll ? attendanceData : attendanceData.slice(0, 4);

  return (
    <div className="glass rounded-xl p-6">
      {header}

      {/* Overall */}
      <div className="mb-6 p-4 rounded-lg bg-white/5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs text-gray-400">Overall attendance</span>
          <span className={cn("text-2xl font-bold tabular-nums", getAttendanceColor(overall))}>
            {overall.toFixed(1)}%
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className={cn("h-full rounded-full", getAttendanceProgressColor(overall))}
            style={{ width: `${Math.min(100, overall)}%` }}
          />
        </div>
        <div className="flex items-center gap-2 mt-3">
          {overall < MIN_REQUIRED ? (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-amber-400">Below the {MIN_REQUIRED}% requirement</span>
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span className="text-xs text-emerald-400">Above the minimum requirement</span>
            </>
          )}
        </div>
      </div>

      {/* Course breakdown */}
      <div className="space-y-4">
        {displayed.map((course, index) => (
          <motion.div
            key={course.code}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white dark:text-white light:text-gray-900 truncate">
                  {course.name}
                </p>
                <p className="text-xs text-gray-500 font-mono">{course.code}</p>
              </div>
              <span
                className={cn(
                  "text-sm font-semibold tabular-nums min-w-[52px] text-right ml-4",
                  getAttendanceColor(course.percentage)
                )}
              >
                {course.percentage.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className={cn("h-full rounded-full", getAttendanceProgressColor(course.percentage))}
                style={{ width: `${Math.min(100, course.percentage)}%` }}
              />
            </div>
          </motion.div>
        ))}
      </div>

      {attendanceData.length > 4 && (
        <button
          onClick={() => setShowAll(!showAll)}
          className="w-full mt-5 text-center text-sm text-blue-400 hover:text-blue-300 transition-colors"
        >
          {showAll ? "Show less" : `Show ${attendanceData.length - 4} more courses`}
        </button>
      )}
    </div>
  );
}
