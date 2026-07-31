"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, ChevronRight, MapPin, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

interface TimetableSlot {
  time: string;
  courseCode: string;
  courseName?: string;
  faculty?: string;
  room?: string;
  building?: string;
}

interface TimetableDay {
  day: string;
  slots: TimetableSlot[];
}

interface CourseDetail {
  courseCode: string;
  courseName: string;
  room: string;
  instructor: string;
}

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function TimetableCardSkeleton() {
  return (
    <div className="glass rounded-xl p-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <SkeletonBox width={40} height={40} rounded="lg" />
          <div className="space-y-2">
            <SkeletonBox width={140} height={18} rounded="sm" />
            <SkeletonBox width={120} height={14} rounded="sm" />
          </div>
        </div>
        <SkeletonBox width={100} height={32} rounded="md" />
      </div>

      {/* Timeline skeleton */}
      <div className="relative">
        <div className="absolute left-[72px] top-4 bottom-4 w-0.5 bg-white/10" />
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="relative flex items-start gap-4 p-3 rounded-lg border border-white/10 bg-white/5">
              {/* Time */}
              <div className="w-16 flex-shrink-0 text-right space-y-1">
                <SkeletonBox width={50} height={14} rounded="sm" className="ml-auto" />
                <SkeletonBox width={40} height={12} rounded="sm" className="ml-auto" />
              </div>

              {/* Dot */}
              <SkeletonBox width={12} height={12} rounded="full" className="mt-1.5 flex-shrink-0" />

              {/* Content */}
              <div className="flex-1 min-w-0 space-y-2">
                <SkeletonBox width="80%" height={14} rounded="sm" />
                <SkeletonBox width="40%" height={12} rounded="sm" />
                <div className="flex gap-4 mt-2">
                  <SkeletonBox width={80} height={12} rounded="sm" />
                  <SkeletonBox width={60} height={12} rounded="sm" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TimetableCard() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [weeklySchedule, setWeeklySchedule] = useState<TimetableDay[]>([]);
  const [courseDetails, setCourseDetails] = useState<CourseDetail[]>([]);

  useEffect(() => {
    fetchTimetable();
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchTimetable = async () => {
    try {
      const response = await fetch("/api/v2/student/timetable");
      const data = await response.json();
      
      if (data.success) {
        // Convert object format { Monday: [...], Tuesday: [...] } to array format
        const scheduleObj = data.weeklySchedule || {};
        const scheduleArray: TimetableDay[] = weekDays.map(day => ({
          day,
          slots: (scheduleObj[day] || []).map((slot: any) => ({
            time: slot.time,
            courseCode: slot.courseCode,
            courseName: slot.courseName,
            faculty: slot.faculty,
            room: slot.room,
            building: slot.building,
          }))
        }));
        setWeeklySchedule(scheduleArray);
        setCourseDetails(data.courseDetails || []);
      }
    } catch (error) {
      console.error("Error fetching timetable:", error);
    } finally {
      setLoading(false);
    }
  };

  const courseMap = new Map<string, CourseDetail>();
  courseDetails.forEach(course => {
    courseMap.set(course.courseCode, course);
  });

  const todayName = dayNames[currentTime.getDay()];
  const todaySchedule = weeklySchedule.find(d => 
    d.day.toLowerCase() === todayName.toLowerCase()
  );

  const todaySlots = todaySchedule?.slots || [];

  const getSlotStatus = (timeStr: string) => {
    const now = currentTime;
    const currentHour = now.getHours();
    const currentMin = now.getMinutes();
    
    // Parse time like "08:00 to 08:50" or "08:00-08:50"
    const timeParts = timeStr.split(/to|-/);
    if (timeParts.length < 2) return "upcoming";
    
    const startParts = timeParts[0].trim().split(":");
    const endParts = timeParts[1].trim().split(":");
    
    const startHour = parseInt(startParts[0]) || 0;
    const startMin = parseInt(startParts[1]) || 0;
    const endHour = parseInt(endParts[0]) || 0;
    const endMin = parseInt(endParts[1]) || 0;
    
    const currentMins = currentHour * 60 + currentMin;
    const startMins = startHour * 60 + startMin;
    const endMins = endHour * 60 + endMin;
    
    if (currentMins >= endMins) return "completed";
    if (currentMins >= startMins) return "ongoing";
    return "upcoming";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "border-green-500/30 bg-green-500/5";
      case "ongoing":
        return "border-blue-500 bg-blue-500/10";
      case "upcoming":
        return "border-white/10 bg-white/5";
      default:
        return "border-white/10";
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <span className="px-2 py-0.5 text-xs font-medium bg-green-500/20 text-green-400 rounded-full">
            Done
          </span>
        );
      case "ongoing":
        return (
          <span className="px-2 py-0.5 text-xs font-medium bg-blue-500/20 text-blue-400 rounded-full animate-pulse">
            Now
          </span>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return <TimetableCardSkeleton />;
  }

  return (
    <div className="glass rounded-xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <Clock className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h3 className="font-semibold text-white dark:text-white light:text-gray-900">Today's Timetable</h3>
            <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600">
              {currentTime.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "short",
              })}
            </p>
          </div>
        </div>
        <Link href="/dashboard/timetable">
          <Button variant="ghost" size="sm" className="text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900">
            Full Schedule
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
      </div>

      {/* Timeline */}
      <div className="relative">
        {todaySlots.length > 0 && (
          <div className="absolute left-[72px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-white/20 via-white/10 to-transparent" />
        )}

        <div className="space-y-3">
          {todaySlots.length > 0 ? (
            todaySlots.map((slot, index) => {
              const status = getSlotStatus(slot.time);
              
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={cn(
                    "relative flex items-start gap-4 p-3 rounded-lg border transition-all",
                    getStatusColor(status),
                    status === "ongoing" && "shadow-lg shadow-blue-500/10"
                  )}
                >
                  {/* Time */}
                  <div className="w-16 flex-shrink-0 text-right">
                    <p className="text-sm font-medium text-white dark:text-white light:text-gray-900">
                      {slot.time.split(/to|-/)[0].trim()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 light:text-gray-400">
                      {slot.time.split(/to|-/)[1]?.trim() || ""}
                    </p>
                  </div>

                  {/* Dot with glow effect for ongoing */}
                  <div className="relative z-10 flex-shrink-0">
                    <div
                      className={cn(
                        "w-3 h-3 rounded-full mt-1.5",
                        status === "completed"
                          ? "bg-green-500"
                          : status === "ongoing"
                          ? "bg-gitamrepo-blue"
                          : "bg-white/30"
                      )}
                    />
                    {status === "ongoing" && (
                      <div className="absolute inset-0 mt-1.5 w-3 h-3 rounded-full bg-blue-500 animate-ping opacity-75" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white dark:text-white light:text-gray-900 truncate">
                          {slot.courseName || slot.courseCode}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-600\">{slot.courseCode}</p>
                      </div>
                      {getStatusBadge(status)}
                    </div>

                    <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-500 light:text-gray-400">
                      {slot.faculty && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {slot.faculty}
                        </span>
                      )}
                      {slot.room && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {slot.room}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })
          ) : (
            <div className="text-center py-8 text-gray-400">
              <Clock className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No classes scheduled for today</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
