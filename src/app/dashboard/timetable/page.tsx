"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  MapPin,
  User,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Coffee,
  X,
  Building,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function TimetablePageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox width={180} height={28} rounded="md" />
          <SkeletonBox width={240} height={16} rounded="sm" />
        </div>
        <div className="flex gap-2">
          <SkeletonBox width={80} height={36} rounded="md" />
          <SkeletonBox width={80} height={36} rounded="md" />
        </div>
      </div>

      {/* Day selector skeleton */}
      <div className="flex justify-center gap-2">
        {[...Array(5)].map((_, i) => (
          <SkeletonBox key={i} width={60} height={36} rounded="md" />
        ))}
      </div>

      {/* Week view skeleton */}
      <div className="glass rounded-xl overflow-hidden">
        {/* Header row */}
        <div className="grid grid-cols-6 border-b border-white/10">
          <div className="p-3 border-r border-white/10">
            <SkeletonBox width={40} height={16} rounded="sm" />
          </div>
          {[...Array(5)].map((_, i) => (
            <div key={i} className="p-3 border-r border-white/10 last:border-r-0">
              <SkeletonBox width={60} height={16} rounded="sm" className="mx-auto" />
            </div>
          ))}
        </div>

        {/* Time slots skeleton */}
        {[...Array(8)].map((_, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-6 border-b border-white/10 last:border-b-0">
            <div className="p-3 border-r border-white/10">
              <SkeletonBox width={80} height={14} rounded="sm" />
            </div>
            {[...Array(5)].map((_, colIdx) => (
              <div key={colIdx} className="p-2 border-r border-white/10 last:border-r-0 min-h-[80px]">
                {Math.random() > 0.4 && (
                  <div className="p-2 bg-white/5 rounded-lg space-y-2">
                    <SkeletonBox width="90%" height={14} rounded="sm" />
                    <SkeletonBox width="60%" height={12} rounded="sm" />
                    <SkeletonBox width="40%" height={10} rounded="sm" />
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

interface CourseDetail {
  courseCode: string;
  courseName: string;
  room: string;
  credits: number;
  type: string;
  category: string;
  instructor: string;
  schedule: string;
}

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

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const shortDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayViewDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const dayViewShortDays = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const getCurrentDayIndex = () => {
  const today = new Date().getDay();
  return today === 0 ? -1 : today - 1;
};

const typeColors = {
  lecture: "bg-chitti-yellow/20 border-chitti-yellow text-chitti-yellow",
  lab: "bg-purple-500/20 border-purple-500 text-purple-400",
  tutorial: "bg-cyan-500/20 border-cyan-500 text-cyan-400",
};

interface SelectedSlotInfo {
  slot: TimetableSlot;
  day: string;
}

export default function TimetablePage() {
  const [selectedDay, setSelectedDay] = useState(Math.max(0, getCurrentDayIndex()));
  const [view, setView] = useState<"day" | "week">("week");
  const [loading, setLoading] = useState(true);
  const [weeklySchedule, setWeeklySchedule] = useState<TimetableDay[]>([]);
  const [courseDetails, setCourseDetails] = useState<CourseDetail[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlotInfo | null>(null);
  const isToday = selectedDay === getCurrentDayIndex();

  useEffect(() => {
    fetchTimetable();
  }, []);

  const fetchTimetable = async () => {
    try {
      const response = await fetch("/api/v2/student/timetable");
      const data = await response.json();
      
      if (data.success) {
        // Convert object format { Monday: [...], Tuesday: [...] } to array format
        const scheduleObj = data.weeklySchedule || {};
        const scheduleArray: TimetableDay[] = days.map(day => ({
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

  const getTimeSlots = () => {
    const times = new Set<string>();
    weeklySchedule.forEach(day => {
      day.slots.forEach(slot => {
        if (slot.time) times.add(slot.time);
      });
    });
    return Array.from(times).sort();
  };

  const timeSlots = getTimeSlots().length > 0 ? getTimeSlots() : [
    "08:00 to 08:50", "09:00 to 09:50", "10:00 to 10:50", "11:00 to 11:50",
    "12:00 to 12:50", "13:00 to 13:50", "14:00 to 14:50", "15:00 to 15:50"
  ];

  const navigateDay = (direction: "prev" | "next") => {
    setSelectedDay((prev) => {
      if (direction === "prev") return prev === 0 ? 4 : prev - 1;
      return prev === 4 ? 0 : prev + 1;
    });
  };

  const getScheduleForDay = (dayName: string) => {
    const daySchedule = weeklySchedule.find(d => 
      d.day.toLowerCase() === dayName.toLowerCase()
    );
    return daySchedule?.slots || [];
  };

  const getClassType = (courseCode: string): "lecture" | "lab" | "tutorial" => {
    if (courseCode.endsWith("P") || courseCode.toLowerCase().includes("lab")) return "lab";
    return "lecture";
  };

  if (loading) {
    return <TimetablePageSkeleton />;
  }

  const DayView = () => {
    const currentDayName = dayViewDays[selectedDay];
    const slots = getScheduleForDay(currentDayName);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => navigateDay("prev")}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-chitti-yellow" />
            <span className="text-lg font-semibold">{currentDayName}</span>
            {isToday && (
              <span className="text-xs bg-chitti-yellow text-black px-2 py-0.5 rounded-full">Today</span>
            )}
          </div>
          <Button variant="ghost" size="icon" onClick={() => navigateDay("next")}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex gap-2 justify-center">
          {dayViewShortDays.map((day, index) => (
            <Button
              key={day}
              variant={selectedDay === index ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedDay(index)}
              className={cn(selectedDay === index && "bg-chitti-yellow text-black hover:bg-chitti-yellow/90")}
            >
              {day}
            </Button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={selectedDay}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-3"
          >
            {slots.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No classes scheduled for {currentDayName}</p>
              </div>
            ) : (
              slots.map((slot, index) => {
                const classType = getClassType(slot.courseCode);
                const TypeIcon = classType === "lab" ? Coffee : BookOpen;

                return (
                  <motion.div
                    key={`${slot.time}-${index}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => setSelectedSlot({ slot, day: currentDayName })}
                    className={cn("glass rounded-xl p-4 border-l-4 cursor-pointer hover:ring-2 hover:ring-white/20 transition-all", typeColors[classType].split(" ")[1])}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm text-gray-400">{slot.time}</span>
                          <span className={cn("text-xs px-2 py-0.5 rounded-full", typeColors[classType])}>
                            {classType}
                          </span>
                        </div>
                        <h3 className="font-semibold text-white">
                          {slot.courseName || slot.courseCode}
                        </h3>
                        <p className="text-sm text-gray-400">{slot.courseCode}</p>
                        
                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-400">
                          {slot.room && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {slot.room}
                            </span>
                          )}
                          {slot.faculty && (
                            <span className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {slot.faculty}
                            </span>
                          )}
                        </div>
                      </div>
                      <TypeIcon className={cn("h-5 w-5", typeColors[classType].split(" ")[2])} />
                    </div>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    );
  };

  const WeekView = () => {
    const todayColumnRef = useRef<HTMLTableCellElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [showTimeColumn, setShowTimeColumn] = useState(true);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    
    // Auto-scroll to today's column on mobile
    useEffect(() => {
      if (todayColumnRef.current && scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        const todayCell = todayColumnRef.current;
        const scrollLeft = todayCell.offsetLeft - container.offsetWidth / 2 + todayCell.offsetWidth / 2;
        container.scrollTo({ left: Math.max(0, scrollLeft), behavior: 'smooth' });
      }
    }, []);
    
    // Auto-hide time column on mobile after inactivity
    const handleInteraction = () => {
      setShowTimeColumn(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        // Only hide on mobile (check screen width)
        if (window.innerWidth < 768) {
          setShowTimeColumn(false);
        }
      }, 3000);
    };
    
    useEffect(() => {
      handleInteraction(); // Initial state
      return () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      };
    }, []);
    
    return (
      <div 
        ref={scrollContainerRef} 
        className="overflow-x-auto"
        onScroll={handleInteraction}
        onTouchStart={handleInteraction}
        onMouseMove={handleInteraction}
      >
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={cn(
                "p-2 text-left text-sm text-gray-400 min-w-[80px] sticky left-0 bg-chitti-dark z-10 transition-opacity duration-300",
                !showTimeColumn && "md:opacity-100 opacity-30"
              )}>Time</th>
              {days.map((day, index) => (
                <th
                  key={day}
                  ref={index === getCurrentDayIndex() ? todayColumnRef : null}
                  className={cn(
                    "p-2 text-center text-sm min-w-[120px]",
                    index === getCurrentDayIndex() ? "text-chitti-yellow font-bold bg-chitti-yellow/5" : "text-gray-400"
                  )}
                >
                  {day}
                  {index === getCurrentDayIndex() && <span className="block text-xs text-gray-500">(Today)</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timeSlots.map((time, timeIndex) => {
              // Check if we need to insert lunch break after this slot
              const isLunchAfterThis = time.startsWith("12:");
              
              return (
                <React.Fragment key={`time-slot-${timeIndex}`}>
                  <tr className="border-t border-white/5">
                    <td className={cn(
                      "p-2 text-sm text-gray-400 whitespace-nowrap sticky left-0 bg-chitti-dark z-10 transition-opacity duration-300",
                      !showTimeColumn && "md:opacity-100 opacity-30"
                    )}>{time.replace(" to ", " - ")}</td>
                    {days.map((day, dayIndex) => {
                      const slots = getScheduleForDay(day);
                      const slot = slots.find(s => s.time === time);
                      const isToday = dayIndex === getCurrentDayIndex();
                      
                      if (!slot) {
                        return (
                          <td key={day} className={cn("p-1", isToday && "bg-chitti-yellow/5")}>
                            <div className="h-20 rounded-xl bg-white/5 flex items-center justify-center text-gray-600">-</div>
                          </td>
                        );
                      }

                      const classType = getClassType(slot.courseCode);

                      return (
                        <td key={day} className={cn("p-1", isToday && "bg-chitti-yellow/5")}>
                          <div 
                            onClick={() => setSelectedSlot({ slot, day })}
                            className={cn(
                              "h-20 rounded-xl p-2 text-xs cursor-pointer hover:ring-2 hover:ring-white/20 transition-all",
                              typeColors[classType]
                            )}
                          >
                            <div className="font-semibold truncate">
                              {slot.courseName?.split(" ").slice(0, 2).join(" ") || slot.courseCode}
                            </div>
                            <div className="text-[10px] opacity-70 truncate">{slot.courseCode}</div>
                            {slot.room && (
                              <div className="text-[10px] opacity-80 truncate flex items-center gap-1 mt-1">
                                <MapPin className="w-2.5 h-2.5" />
                                {slot.building ? `${slot.building}/${slot.room}` : slot.room}
                              </div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                  {isLunchAfterThis && (
                    <tr className="border-t border-white/5">
                      <td className="p-2 text-sm text-gray-400">13:00 - 14:00</td>
                      <td colSpan={6} className="p-1">
                        <div className="h-12 rounded-xl bg-white/5 flex items-center justify-center text-gray-500">
                          🍽️ Lunch Break
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        <div className="flex items-center gap-6 mt-4 text-sm text-gray-400">
          <span className="font-medium">Legend</span>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-chitti-yellow/20 border border-chitti-yellow" />
            <span>Lecture</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-purple-500/20 border border-purple-500" />
            <span>Lab</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Timetable</h1>
          <p className="text-gray-400 mt-1">Your weekly class schedule</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={view === "day" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("day")}
            className={cn(view === "day" && "bg-chitti-yellow text-black")}
          >
            Day View
          </Button>
          <Button
            variant={view === "week" ? "default" : "outline"}
            size="sm"
            onClick={() => setView("week")}
            className={cn(view === "week" && "bg-chitti-yellow text-black")}
          >
            Week View
          </Button>
        </div>
      </div>

      {courseDetails.length > 0 && (
        <div className="glass rounded-xl p-4">
          <h3 className="text-sm font-medium text-gray-400 mb-3">Current Semester Courses ({courseDetails.length})</h3>
          <div className="flex flex-wrap gap-2">
            {courseDetails.map((course) => (
              <div key={course.courseCode} className="text-xs bg-white/10 rounded-full px-3 py-1 flex items-center gap-2">
                <span className="font-medium text-chitti-yellow">{course.courseCode}</span>
                <span className="text-gray-400">{course.courseName}</span>
                <span className="text-gray-500">• {course.instructor}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass rounded-xl p-6">
        {view === "day" ? <DayView /> : <WeekView />}
      </div>

      {/* Class Detail Modal */}
      <AnimatePresence>
        {selectedSlot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedSlot(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="glass rounded-2xl p-6 max-w-md w-full border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Class Details</h3>
                <button
                  onClick={() => setSelectedSlot(null)}
                  className="p-1 rounded-xl hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>
              
              <div className="space-y-4">
                {/* Course Name */}
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Course</p>
                  <p className="text-white font-medium">{selectedSlot.slot.courseName || "N/A"}</p>
                  <p className="text-sm text-gray-400">{selectedSlot.slot.courseCode}</p>
                </div>
                
                {/* Day & Time */}
                <div className="flex gap-4">
                  <div className="flex-1">
                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Day</p>
                    <div className="flex items-center gap-2 text-white">
                      <Calendar className="w-4 h-4 text-chitti-yellow" />
                      {selectedSlot.day}
                    </div>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Time</p>
                    <div className="flex items-center gap-2 text-white">
                      <Clock className="w-4 h-4 text-chitti-yellow" />
                      {selectedSlot.slot.time || "N/A"}
                    </div>
                  </div>
                </div>
                
                {/* Location */}
                <div className="flex gap-4">
                  <div className="flex-1">
                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Room</p>
                    <div className="flex items-center gap-2 text-white">
                      <MapPin className="w-4 h-4 text-blue-400" />
                      {selectedSlot.slot.room || "N/A"}
                    </div>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Building</p>
                    <div className="flex items-center gap-2 text-white">
                      <Building className="w-4 h-4 text-blue-400" />
                      {selectedSlot.slot.building || "N/A"}
                    </div>
                  </div>
                </div>
                
                {/* Faculty */}
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Faculty</p>
                  <div className="flex items-center gap-2 text-white">
                    <User className="w-4 h-4 text-green-400" />
                    {selectedSlot.slot.faculty || "N/A"}
                  </div>
                </div>
                
                {/* Type Badge */}
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Type</p>
                  <span className={cn(
                    "inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm",
                    typeColors[getClassType(selectedSlot.slot.courseCode)]
                  )}>
                    {getClassType(selectedSlot.slot.courseCode) === "lab" ? (
                      <Coffee className="w-4 h-4" />
                    ) : (
                      <BookOpen className="w-4 h-4" />
                    )}
                    {getClassType(selectedSlot.slot.courseCode).charAt(0).toUpperCase() + getClassType(selectedSlot.slot.courseCode).slice(1)}
                  </span>
                </div>
              </div>
              
              <Button
                onClick={() => setSelectedSlot(null)}
                className="w-full mt-6 bg-chitti-yellow text-black hover:bg-chitti-yellow/90"
              >
                Close
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
