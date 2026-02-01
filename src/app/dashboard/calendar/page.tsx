"use client";

import { useState, useMemo, useRef, useEffect, Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Filter,
  BookOpen,
  PartyPopper,
  GraduationCap,
  LayoutGrid,
  CalendarDays,
  List,
  X,
  Clock,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import calendarData from "@/data/academic-calendar.json";

// View types
type CalendarView = "month" | "year" | "agenda";

// Types
interface CalendarEvent {
  date: string;
  title: string;
  type: "academic" | "holiday";
  campuses: string[];
}

interface MonthData {
  month: string;
  year: number;
  events: CalendarEvent[];
}

// Campus colors matching the JSON
const campusColors: Record<string, string> = {
  VSP: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  HYD: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  BLR: "bg-green-500/20 text-green-400 border-green-500/30",
};

const eventTypeColors: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  academic: { bg: "bg-chitti-yellow/20", text: "text-chitti-yellow", border: "border-chitti-yellow/30", dot: "bg-chitti-yellow" },
  holiday: { bg: "bg-red-500/20", text: "text-red-400", border: "border-red-500/30", dot: "bg-red-500" },
};

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const getMonthIndex = (monthName: string): number => {
  return monthNames.findIndex(m => m.toLowerCase() === monthName.toLowerCase());
};

const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month + 1, 0).getDate();
};

const getFirstDayOfMonth = (year: number, month: number): number => {
  return new Date(year, month, 1).getDay();
};

// Parse date ranges like "17-25" or single dates like "05"
const parseDateRange = (dateStr: string): number[] => {
  if (dateStr.includes("-") && dateStr.length > 3) {
    const [start, end] = dateStr.split("-").map(d => parseInt(d.trim()));
    const dates: number[] = [];
    for (let i = start; i <= end; i++) {
      dates.push(i);
    }
    return dates;
  }
  return [parseInt(dateStr)];
};

export default function AcademicCalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [currentView, setCurrentView] = useState<CalendarView>("month");
  const [selectedCampus, setSelectedCampus] = useState<string | "all">("all");
  const [selectedType, setSelectedType] = useState<string | "all">("all");
  const [selectedEvents, setSelectedEvents] = useState<CalendarEvent[]>([]);
  const [selectedEventDate, setSelectedEventDate] = useState<{ day: string; month: string; year: number } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [agendaMonthIndex, setAgendaMonthIndex] = useState(0);
  
  // Ref for agenda scroll container
  const agendaContainerRef = useRef<HTMLDivElement>(null);
  const monthRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Get all months from calendar data
  const allMonths = useMemo(() => {
    const months: MonthData[] = [];
    
    // Add odd semester months
    if (calendarData.semesters?.odd?.months) {
      months.push(...(calendarData.semesters.odd.months as MonthData[]));
    }
    
    // Add even semester months
    if (calendarData.semesters?.even?.months) {
      months.push(...(calendarData.semesters.even.months as MonthData[]));
    }
    
    return months;
  }, []);

  // Get current month data
  const currentMonthData = useMemo(() => {
    const monthName = monthNames[currentDate.getMonth()];
    const year = currentDate.getFullYear();
    
    return allMonths.find(
      m => m.month.toLowerCase() === monthName.toLowerCase() && m.year === year
    );
  }, [currentDate, allMonths]);

  // Get events for the current month filtered by campus and type
  const filteredEvents = useMemo(() => {
    if (!currentMonthData?.events) return [];
    
    return currentMonthData.events.filter(event => {
      const campusMatch = selectedCampus === "all" || event.campuses.includes(selectedCampus);
      const typeMatch = selectedType === "all" || event.type === selectedType;
      return campusMatch && typeMatch;
    });
  }, [currentMonthData, selectedCampus, selectedType]);

  // Map events to days
  const eventsByDay = useMemo(() => {
    const map = new Map<number, CalendarEvent[]>();
    
    filteredEvents.forEach(event => {
      const dates = parseDateRange(event.date);
      dates.forEach(day => {
        const existing = map.get(day) || [];
        existing.push(event);
        map.set(day, existing);
      });
    });
    
    return map;
  }, [filteredEvents]);

  // Get all events for the year view with filtering
  const yearEvents = useMemo(() => {
    const year = currentDate.getFullYear();
    const eventsMap = new Map<string, CalendarEvent[]>(); // key: "month-day"
    
    allMonths.forEach(monthData => {
      if (monthData.year !== year) return;
      const monthIndex = getMonthIndex(monthData.month);
      
      monthData.events?.forEach(event => {
        const campusMatch = selectedCampus === "all" || event.campuses.includes(selectedCampus);
        const typeMatch = selectedType === "all" || event.type === selectedType;
        if (!campusMatch || !typeMatch) return;
        
        const dates = parseDateRange(event.date);
        dates.forEach(day => {
          const key = `${monthIndex}-${day}`;
          const existing = eventsMap.get(key) || [];
          existing.push(event);
          eventsMap.set(key, existing);
        });
      });
    });
    
    return eventsMap;
  }, [allMonths, currentDate, selectedCampus, selectedType]);

  // Get agenda events (grouped by date for the entire academic year)
  const agendaEvents = useMemo(() => {
    const events: { event: CalendarEvent; date: Date; monthName: string }[] = [];
    
    allMonths.forEach(monthData => {
      const monthIndex = getMonthIndex(monthData.month);
      
      monthData.events?.forEach(event => {
        const campusMatch = selectedCampus === "all" || event.campuses.includes(selectedCampus);
        const typeMatch = selectedType === "all" || event.type === selectedType;
        if (!campusMatch || !typeMatch) return;
        
        const dates = parseDateRange(event.date);
        const firstDay = dates[0];
        const eventDate = new Date(monthData.year, monthIndex, firstDay);
        
        events.push({
          event,
          date: eventDate,
          monthName: monthData.month,
        });
      });
    });
    
    return events.sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [allMonths, selectedCampus, selectedType]);

  // Get unique month-year list from agenda events for navigation
  const agendaMonthsList = useMemo(() => {
    const uniqueMonths: string[] = [];
    agendaEvents.forEach(item => {
      const key = `${item.monthName} ${item.date.getFullYear()}`;
      if (!uniqueMonths.includes(key)) {
        uniqueMonths.push(key);
      }
    });
    return uniqueMonths;
  }, [agendaEvents]);

  // Reset agenda month index when switching to agenda view or when filters change
  useEffect(() => {
    if (currentView === "agenda" && agendaMonthsList.length > 0) {
      // Find the current month in the list, or default to first
      const today = new Date();
      const currentMonthKey = `${monthNames[today.getMonth()]} ${today.getFullYear()}`;
      const idx = agendaMonthsList.findIndex(m => m === currentMonthKey);
      setAgendaMonthIndex(idx >= 0 ? idx : 0);
    }
  }, [currentView, agendaMonthsList]);

  // Scroll to month when agendaMonthIndex changes
  useEffect(() => {
    if (currentView === "agenda" && agendaMonthsList.length > 0) {
      const monthKey = agendaMonthsList[agendaMonthIndex];
      const monthElement = monthRefs.current.get(monthKey);
      if (monthElement && agendaContainerRef.current) {
        monthElement.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [agendaMonthIndex, currentView, agendaMonthsList]);

  // Calendar grid data
  const calendarGrid = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    
    const grid: (number | null)[] = [];
    
    // Add empty cells for days before the first of the month
    for (let i = 0; i < firstDay; i++) {
      grid.push(null);
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      grid.push(day);
    }
    
    return grid;
  }, [currentDate]);

  const navigateMonth = (direction: "prev" | "next") => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === "prev") {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
    setSelectedEvents([]);
  };

  const navigateYear = (direction: "prev" | "next") => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === "prev") {
        newDate.setFullYear(newDate.getFullYear() - 1);
      } else {
        newDate.setFullYear(newDate.getFullYear() + 1);
      }
      return newDate;
    });
    setSelectedEvents([]);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedEvents([]);
    // Also reset agenda to current month
    if (currentView === "agenda" && agendaMonthsList.length > 0) {
      const today = new Date();
      const currentMonthKey = `${monthNames[today.getMonth()]} ${today.getFullYear()}`;
      const idx = agendaMonthsList.findIndex(m => m === currentMonthKey);
      setAgendaMonthIndex(idx >= 0 ? idx : 0);
    }
  };

  const navigateAgenda = (direction: "prev" | "next") => {
    setAgendaMonthIndex(prev => {
      if (direction === "prev") {
        return Math.max(0, prev - 1);
      } else {
        return Math.min(agendaMonthsList.length - 1, prev + 1);
      }
    });
  };

  const openEventDialog = (events: CalendarEvent[], dateInfo?: { day: string; month: string; year: number }) => {
    setSelectedEvents(events);
    setSelectedEventDate(dateInfo || null);
    setDialogOpen(true);
  };

  const isToday = (day: number): boolean => {
    const today = new Date();
    return (
      day === today.getDate() &&
      currentDate.getMonth() === today.getMonth() &&
      currentDate.getFullYear() === today.getFullYear()
    );
  };

  // Get upcoming events (next 7 days from today)
  const upcomingEvents = useMemo(() => {
    const today = new Date();
    const upcoming: { event: CalendarEvent; date: Date }[] = [];
    
    allMonths.forEach(monthData => {
      const monthIndex = getMonthIndex(monthData.month);
      
      monthData.events?.forEach(event => {
        const dates = parseDateRange(event.date);
        dates.forEach(day => {
          const eventDate = new Date(monthData.year, monthIndex, day);
          const diffDays = Math.ceil((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          
          if (diffDays >= 0 && diffDays <= 7) {
            const campusMatch = selectedCampus === "all" || event.campuses.includes(selectedCampus);
            if (campusMatch) {
              upcoming.push({ event, date: eventDate });
            }
          }
        });
      });
    });
    
    return upcoming.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 5);
  }, [allMonths, selectedCampus]);

  return (
    <div className="space-y-6 pb-20">
      {/* Event Detail Dialog - Shows all events for selected date */}
      <AnimatePresence>
        {dialogOpen && selectedEvents.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setDialogOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass rounded-xl p-6 max-w-md w-full border border-white/10 max-h-[80vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {selectedEvents.length === 1 ? "Event Details" : `${selectedEvents.length} Events`}
                  </h2>
                  {selectedEventDate && (
                    <p className="text-sm text-gray-400 mt-1">
                      {selectedEventDate.day} {selectedEventDate.month} {selectedEventDate.year}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setDialogOpen(false)}
                  className="text-gray-400 hover:text-white p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="space-y-4">
                {selectedEvents.map((event, index) => (
                  <div 
                    key={`${event.title}-${index}`}
                    className={cn(
                      "p-4 rounded-xl border",
                      eventTypeColors[event.type].border,
                      eventTypeColors[event.type].bg
                    )}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className={cn(
                        "w-2 h-2 rounded-full",
                        eventTypeColors[event.type].dot
                      )} />
                      <span className={cn(
                        "text-xs font-medium",
                        eventTypeColors[event.type].text
                      )}>
                        {event.type === "holiday" ? "Holiday" : "Academic"}
                      </span>
                    </div>
                    
                    <h3 className="text-white font-semibold mb-2">{event.title}</h3>
                    
                    <div className="flex items-center gap-2 text-gray-400 text-sm mb-2">
                      <Clock className="w-3 h-3" />
                      <span>{event.date}</span>
                    </div>
                    
                    <div className="flex flex-wrap gap-1">
                      {event.campuses.map(campus => (
                        <span
                          key={campus}
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-medium",
                            campusColors[campus]
                          )}
                        >
                          {campus}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 pt-4 border-t border-white/10">
                <Button
                  onClick={() => setDialogOpen(false)}
                  className="w-full bg-chitti-yellow text-black hover:bg-chitti-yellow-dark"
                >
                  Close
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <CalendarIcon className="w-6 h-6 text-chitti-yellow" />
          Academic Calendar
        </h1>
        <p className="text-gray-400 mt-1">
          {calendarData.academicYear} • {calendarData.institution}
        </p>
      </div>

      {/* Filters Bar */}
      <div className="glass rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* View Tabs */}
          <div className="flex items-center bg-white/5 rounded-lg p-1 border border-white/10">
            <button
              onClick={() => setCurrentView("month")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
                currentView === "month"
                  ? "bg-chitti-yellow text-black"
                  : "text-gray-400 hover:text-white"
              )}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Month</span>
            </button>
            <button
              onClick={() => setCurrentView("year")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
                currentView === "year"
                  ? "bg-chitti-yellow text-black"
                  : "text-gray-400 hover:text-white"
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Year</span>
            </button>
            <button
              onClick={() => setCurrentView("agenda")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
                currentView === "agenda"
                  ? "bg-chitti-yellow text-black"
                  : "text-gray-400 hover:text-white"
              )}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Agenda</span>
            </button>
          </div>
          
          <button
            onClick={goToToday}
            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-chitti-yellow/30 text-chitti-yellow hover:bg-chitti-yellow/10 transition-colors"
          >
            Today
          </button>

          {/* Divider */}
          <div className="w-px h-6 bg-white/10 hidden sm:block" />
          
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-400">Filter:</span>
          </div>
          
          {/* Campus Filter */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCampus("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                selectedCampus === "all"
                  ? "bg-white/10 text-white border-white/30"
                  : "border-white/10 text-gray-400 hover:bg-white/5"
              )}
            >
              All Campuses
            </button>
            {calendarData.campuses.map(campus => (
              <button
                key={campus}
                onClick={() => setSelectedCampus(campus)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                  selectedCampus === campus
                    ? campusColors[campus]
                    : "border-white/10 text-gray-400 hover:bg-white/5"
                )}
              >
                {campus}
              </button>
            ))}
          </div>
          
          {/* Event Type Filter */}
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedType("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                selectedType === "all"
                  ? "bg-white/10 text-white border-white/30"
                  : "border-white/10 text-gray-400 hover:bg-white/5"
              )}
            >
              All Events
            </button>
            <button
              onClick={() => setSelectedType("academic")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1",
                selectedType === "academic"
                  ? eventTypeColors.academic.bg + " " + eventTypeColors.academic.text + " " + eventTypeColors.academic.border
                  : "border-white/10 text-gray-400 hover:bg-white/5"
              )}
            >
              <BookOpen className="w-3 h-3" />
              Academic
            </button>
            <button
              onClick={() => setSelectedType("holiday")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1",
                selectedType === "holiday"
                  ? eventTypeColors.holiday.bg + " " + eventTypeColors.holiday.text + " " + eventTypeColors.holiday.border
                  : "border-white/10 text-gray-400 hover:bg-white/5"
              )}
            >
              <PartyPopper className="w-3 h-3" />
              Holidays
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Views */}
        <div className={cn(
          "glass rounded-xl p-4 sm:p-6",
          currentView === "agenda" ? "lg:col-span-3" : "lg:col-span-2"
        )}>
          {/* Navigation Header */}
          <div className="flex items-center justify-between mb-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (currentView === "agenda") {
                  navigateAgenda("prev");
                } else if (currentView === "year") {
                  navigateYear("prev");
                } else {
                  navigateMonth("prev");
                }
              }}
              className="text-gray-400 hover:text-white"
              disabled={currentView === "agenda" && agendaMonthIndex === 0}
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            
            <h2 className="text-xl font-bold text-white">
              {currentView === "year" 
                ? currentDate.getFullYear()
                : currentView === "agenda"
                ? agendaMonthsList[agendaMonthIndex] || "Academic Year"
                : `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`
              }
            </h2>
            
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (currentView === "agenda") {
                  navigateAgenda("next");
                } else if (currentView === "year") {
                  navigateYear("next");
                } else {
                  navigateMonth("next");
                }
              }}
              className="text-gray-400 hover:text-white"
              disabled={currentView === "agenda" && agendaMonthIndex === agendaMonthsList.length - 1}
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          {/* Month View */}
          {currentView === "month" && (
            <>
              {/* Week Days Header */}
              <div className="grid grid-cols-7 gap-1 mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                  <div
                    key={day}
                    className="text-center text-xs font-medium text-gray-500 py-2"
                  >
                    {day}
                  </div>
                ))}
              </div>
              
              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {calendarGrid.map((day, index) => {
                  if (day === null) {
                    return <div key={`empty-${index}`} className="aspect-square rounded-lg border border-white/5" />;
                  }
                  
                  const dayEvents = eventsByDay.get(day) || [];
                  const hasHoliday = dayEvents.some(e => e.type === "holiday");
                  const hasAcademic = dayEvents.some(e => e.type === "academic");
                  
                  return (
                    <motion.button
                      key={day}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => dayEvents.length > 0 && openEventDialog(dayEvents, { day: day.toString(), month: currentMonthData?.month || monthNames[currentDate.getMonth()], year: currentDate.getFullYear() })}
                      className={cn(
                        "aspect-square rounded-lg flex flex-col items-center justify-center relative transition-colors border",
                        isToday(day)
                          ? "bg-chitti-yellow text-black font-bold border-chitti-yellow"
                          : dayEvents.length > 0
                          ? "bg-white/5 hover:bg-white/10 cursor-pointer border-white/10"
                          : "border-white/5 hover:border-white/10 hover:bg-white/5",
                        hasHoliday && !isToday(day) && "ring-1 ring-red-500/50"
                      )}
                    >
                      <span className={cn(
                        "text-sm",
                        isToday(day) ? "text-black" : "text-white"
                      )}>
                        {day}
                      </span>
                      
                      {/* Event Indicators */}
                      {dayEvents.length > 0 && (
                        <div className="absolute bottom-1 flex gap-0.5">
                          {hasHoliday && (
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                          )}
                          {hasAcademic && (
                            <span className="w-1.5 h-1.5 rounded-full bg-chitti-yellow" />
                          )}
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
              
              {/* Legend */}
              <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/10">
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <span className="w-2 h-2 rounded-full bg-chitti-yellow" />
                  Academic Event
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <span className="w-2 h-2 rounded-full bg-red-500" />
                  Holiday
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <span className="w-4 h-4 rounded bg-chitti-yellow" />
                  Today
                </div>
              </div>
            </>
          )}

          {/* Year View */}
          {currentView === "year" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {monthNames.map((month, monthIndex) => {
                const monthDate = new Date(currentDate.getFullYear(), monthIndex, 1);
                const daysInMonth = getDaysInMonth(currentDate.getFullYear(), monthIndex);
                const firstDay = getFirstDayOfMonth(currentDate.getFullYear(), monthIndex);
                const today = new Date();
                const isCurrentMonth = today.getMonth() === monthIndex && today.getFullYear() === currentDate.getFullYear();
                
                // Get events for this month
                const monthEventsMap = new Map<number, CalendarEvent[]>();
                const key = `${monthIndex}`;
                for (let d = 1; d <= daysInMonth; d++) {
                  const events = yearEvents.get(`${monthIndex}-${d}`);
                  if (events) monthEventsMap.set(d, events);
                }
                
                return (
                  <motion.div
                    key={month}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: monthIndex * 0.03 }}
                    className={cn(
                      "rounded-xl border overflow-hidden",
                      isCurrentMonth ? "border-chitti-yellow/50 bg-chitti-yellow/5" : "border-white/10 bg-white/5"
                    )}
                  >
                    <button
                      onClick={() => {
                        setCurrentDate(monthDate);
                        setCurrentView("month");
                      }}
                      className="w-full px-3 py-2 text-center font-semibold text-sm hover:bg-white/10 transition-colors"
                    >
                      <span className={isCurrentMonth ? "text-chitti-yellow" : "text-white"}>{month}</span>
                    </button>
                    
                    <div className="grid grid-cols-7 text-center text-[10px] font-medium text-gray-500 px-2">
                      {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                        <div key={`${month}-${d}-${i}`} className="py-1">{d}</div>
                      ))}
                    </div>
                    
                    <div className="grid grid-cols-7 gap-0.5 p-2 text-[10px]">
                      {/* Empty cells for days before the first of the month */}
                      {Array.from({ length: firstDay }).map((_, i) => (
                        <div key={`empty-${i}`} className="aspect-square" />
                      ))}
                      
                      {/* Days of the month */}
                      {Array.from({ length: daysInMonth }).map((_, i) => {
                        const day = i + 1;
                        const dayEvents = monthEventsMap.get(day) || [];
                        const hasHoliday = dayEvents.some(e => e.type === "holiday");
                        const hasAcademic = dayEvents.some(e => e.type === "academic");
                        const isToday = today.getDate() === day && isCurrentMonth;
                        
                        return (
                          <button
                            key={day}
                            onClick={() => dayEvents.length > 0 && openEventDialog(dayEvents, { day: day.toString(), month, year: currentDate.getFullYear() })}
                            className={cn(
                              "aspect-square flex flex-col items-center justify-center rounded relative",
                              isToday
                                ? "bg-chitti-yellow text-black font-bold"
                                : dayEvents.length > 0
                                ? "hover:bg-white/20 cursor-pointer"
                                : "text-gray-400"
                            )}
                          >
                            {day}
                            {dayEvents.length > 0 && (
                              <div className="absolute bottom-0 flex gap-0.5">
                                {hasHoliday && <span className="w-1 h-1 rounded-full bg-red-500" />}
                                {hasAcademic && <span className="w-1 h-1 rounded-full bg-chitti-yellow" />}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Agenda View */}
          {currentView === "agenda" && (
            <div ref={agendaContainerRef} className="space-y-4 max-h-[70vh] overflow-y-auto scroll-smooth">
              {agendaEvents.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <CalendarIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No events found</p>
                  <p className="text-sm mt-1">Try adjusting your filters</p>
                </div>
              ) : (
                <>
                  {/* Group events by month */}
                  {Object.entries(
                    agendaEvents.reduce((acc, item) => {
                      const key = `${item.monthName} ${item.date.getFullYear()}`;
                      if (!acc[key]) acc[key] = [];
                      acc[key].push(item);
                      return acc;
                    }, {} as Record<string, typeof agendaEvents>)
                  ).map(([monthYear, events]) => {
                    const isCurrentNavMonth = agendaMonthsList[agendaMonthIndex] === monthYear;
                    return (
                    <div 
                      key={monthYear}
                      ref={(el) => {
                        if (el) monthRefs.current.set(monthYear, el);
                      }}
                    >
                      <h3 className={cn(
                        "text-sm font-semibold mb-3 sticky top-0 backdrop-blur-sm py-2 px-3 rounded-lg transition-colors",
                        isCurrentNavMonth 
                          ? "bg-chitti-yellow/40 text-chitti-yellow border border-chitti-yellow/50" 
                          : "bg-chitti-dark-light/95 text-gray-400"
                      )}>
                        {monthYear}
                      </h3>
                      <div className="space-y-2">
                        {events.map(({ event, date, monthName }, index) => {
                          const today = new Date();
                          const isPast = date < today && !(date.toDateString() === today.toDateString());
                          
                          return (
                            <motion.div
                              key={`${event.title}-${index}`}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.02 }}
                              onClick={() => openEventDialog([event], { day: event.date, month: monthName, year: date.getFullYear() })}
                              className={cn(
                                "p-4 rounded-xl border cursor-pointer transition-all hover:scale-[1.01]",
                                eventTypeColors[event.type].border,
                                isPast ? "opacity-60" : "",
                                "hover:bg-white/5"
                              )}
                            >
                              <div className="flex items-start gap-4">
                                <div className={cn(
                                  "w-14 h-14 rounded-xl flex flex-col items-center justify-center flex-shrink-0",
                                  event.type === "holiday" ? "bg-red-500/20" : "bg-chitti-yellow/20"
                                )}>
                                  <span className={cn(
                                    "text-xs font-medium uppercase",
                                    event.type === "holiday" ? "text-red-400" : "text-chitti-yellow"
                                  )}>
                                    {date.toLocaleDateString("en", { month: "short" })}
                                  </span>
                                  <span className={cn(
                                    "text-xl font-bold -mt-0.5",
                                    event.type === "holiday" ? "text-red-400" : "text-chitti-yellow"
                                  )}>
                                    {event.date.includes("-") ? event.date.split("-")[0] : event.date}
                                  </span>
                                </div>
                                
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className={cn(
                                      "text-[10px] font-medium px-1.5 py-0.5 rounded-full",
                                      eventTypeColors[event.type].bg,
                                      eventTypeColors[event.type].text
                                    )}>
                                      {event.type === "holiday" ? "Holiday" : "Academic"}
                                    </span>
                                    {event.date.includes("-") && (
                                      <span className="text-[10px] text-gray-500">
                                        {event.date}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-white font-medium">{event.title}</p>
                                  <div className="flex flex-wrap gap-1 mt-2">
                                    {event.campuses.map(campus => (
                                      <span
                                        key={campus}
                                        className={cn(
                                          "px-1.5 py-0.5 rounded text-[10px] font-medium",
                                          campusColors[campus]
                                        )}
                                      >
                                        {campus}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                                
                                <ChevronRight className="w-5 h-5 text-gray-500 flex-shrink-0" />
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        {/* Sidebar - Events List (hide in agenda view) */}
        {currentView !== "agenda" && (
          <div className="space-y-4">
            {/* Upcoming Events */}
            <div className="glass rounded-xl p-4">
              <h3 className="text-white font-medium flex items-center gap-2 mb-4">
                <CalendarIcon className="w-4 h-4 text-chitti-yellow" />
                Upcoming Events
              </h3>
              
              {upcomingEvents.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-4">
                  No upcoming events in the next 7 days
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingEvents.map(({ event, date }, index) => (
                    <motion.div
                      key={`${event.title}-${index}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={cn(
                        "p-3 rounded-xl border cursor-pointer transition-colors",
                        eventTypeColors[event.type].border,
                        "hover:bg-white/5"
                      )}
                      onClick={() => openEventDialog([event], { day: event.date, month: date.toLocaleDateString("en", { month: "long" }), year: date.getFullYear() })}
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex flex-col items-center justify-center flex-shrink-0",
                          event.type === "holiday" ? "bg-red-500/20" : "bg-chitti-yellow/20"
                        )}>
                          <span className={cn(
                            "text-xs font-medium",
                            event.type === "holiday" ? "text-red-400" : "text-chitti-yellow"
                          )}>
                            {date.toLocaleDateString("en", { month: "short" })}
                          </span>
                          <span className={cn(
                            "text-lg font-bold -mt-1",
                            event.type === "holiday" ? "text-red-400" : "text-chitti-yellow"
                          )}>
                            {date.getDate()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-sm font-medium truncate">
                            {event.title}
                          </p>
                          <div className="flex items-center gap-1 mt-1">
                            {event.campuses.slice(0, 2).map(campus => (
                              <span
                                key={campus}
                                className={cn(
                                  "px-1.5 py-0.5 rounded text-[10px] font-medium",
                                  campusColors[campus]
                                )}
                              >
                                {campus}
                              </span>
                            ))}
                            {event.campuses.length > 2 && (
                              <span className="text-[10px] text-gray-500">
                                +{event.campuses.length - 2}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Month Events Summary */}
            <div className="glass rounded-xl p-4">
              <h3 className="text-white font-medium flex items-center gap-2 mb-4">
                <GraduationCap className="w-4 h-4 text-chitti-yellow" />
                This Month
              </h3>
              
              {filteredEvents.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-4">
                  No events for this month
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {filteredEvents.map((event, index) => (
                    <div
                      key={`${event.title}-${index}`}
                      onClick={() => openEventDialog([event], { day: event.date, month: currentMonthData?.month || monthNames[currentDate.getMonth()], year: currentDate.getFullYear() })}
                      className={cn(
                        "p-2 rounded-lg border cursor-pointer transition-colors flex items-center gap-2",
                        eventTypeColors[event.type].border,
                        "hover:bg-white/5"
                      )}
                    >
                      <span className={cn(
                        "w-6 h-6 rounded flex items-center justify-center text-xs font-bold flex-shrink-0",
                        event.type === "holiday" ? "bg-red-500/20 text-red-400" : "bg-chitti-yellow/20 text-chitti-yellow"
                      )}>
                        {event.date.split("-")[0]}
                      </span>
                      <span className="text-sm text-white truncate">{event.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
