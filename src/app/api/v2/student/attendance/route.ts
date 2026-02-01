import { NextResponse } from "next/server";
import { getAttendance, getOverallAttendance, getTimetable } from "@/lib/gitam/mobile-api";
import { getSession } from "@/lib/session";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const regdno = session.studentId || session.userId;
    
    if (!regdno) {
      return NextResponse.json({ error: "No student ID found" }, { status: 400 });
    }

    console.log(`[API] Fetching attendance for ${regdno} via Mobile API`);
    
    // getAttendance returns AttendanceResponse with today/yesterday/sem
    const result = await getAttendance(regdno);
    
    // Also get timetable for student info and daily class counts
    const timetable = await getTimetable(regdno);

    // Calculate overall attendance
    const overall = getOverallAttendance(result);
    
    // Calculate daily class counts from timetable
    const dailyClassCounts: Record<string, number> = {};
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    for (const day of days) {
      const slots = (timetable as Record<string, any>)[day] || [];
      dailyClassCounts[day] = slots.length;
    }
    
    // Map semester attendance records
    // We only have percentage, so we'll estimate counts based on a typical semester
    const records = result.sem?.map(r => {
      const percentage = parseFloat(r.percentage) || 0;
      // Estimate: typical course has ~40-50 classes per semester
      // We'll show what we know and let the UI handle missing data
      return {
        courseCode: r.coursecode,
        courseName: r.coursename,
        percentage,
        // These are estimates - actual data may vary
        totalClasses: 0, // Unknown from API
        present: 0,
        absent: 0,
      };
    }) || [];

    // Today's attendance
    const todayAttendance = result.today?.map(t => ({
      time: t.date,
      course: t.course,
      faculty: t.faculty,
      status: t.status,
    })) || [];

    // Yesterday's attendance
    const yesterdayAttendance = result.yesterday?.map(t => ({
      time: t.date,
      course: t.course,
      faculty: t.faculty,
      status: t.status,
    })) || [];

    return NextResponse.json({
      success: true,
      overall,
      records,
      today: todayAttendance,
      yesterday: yesterdayAttendance,
      dailyClassCounts,
      studentInfo: {
        name: timetable.name,
        regdno: timetable.regdno,
        campus: timetable.campus,
        branch: timetable.branch,
        semester: timetable.semester || timetable.curr_sem,
      },
    });
  } catch (error) {
    console.error("[API] Error fetching attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance data" },
      { status: 500 }
    );
  }
}
