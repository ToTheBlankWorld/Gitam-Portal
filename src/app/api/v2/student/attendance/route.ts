import { NextResponse } from "next/server";
import { getAttendance, getOverallAttendance, getTimetable } from "@/lib/gitam/mobile-api";
import { getProfile } from "@/lib/gitam/glearn";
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

    console.log(`[Attendance API] Fetching attendance for ${regdno}`);

    const profile = await getProfile(regdno);
    const studentInfo = {
      name: profile?.name || "",
      regdno: profile?.regdno || regdno,
      campus: profile?.campus || "",
      branch: profile?.branch || "",
      semester: profile?.semester || "",
    };

    // Attendance and timetable still come from the legacy batch edge function.
    let result: Awaited<ReturnType<typeof getAttendance>>;
    let timetable: Awaited<ReturnType<typeof getTimetable>>;
    try {
      [result, timetable] = await Promise.all([getAttendance(regdno), getTimetable(regdno)]);
    } catch (error) {
      console.warn(`[Attendance API] Upstream unavailable: ${error instanceof Error ? error.message : error}`);
      return NextResponse.json({
        success: false,
        unavailable: true,
        error: "Attendance service is temporarily unavailable",
        overall: 0,
        records: [],
        today: [],
        yesterday: [],
        dailyClassCounts: {},
        studentInfo,
      });
    }

    const overall = getOverallAttendance(result);

    const dailyClassCounts: Record<string, number> = {};
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    for (const day of days) {
      const slots = (timetable as Record<string, any>)[day] || [];
      dailyClassCounts[day] = slots.length;
    }

    // The upstream only exposes a percentage, not raw class counts.
    const records = result.sem?.map(r => ({
      courseCode: r.coursecode,
      courseName: r.coursename,
      percentage: parseFloat(r.percentage) || 0,
      totalClasses: 0,
      present: 0,
      absent: 0,
    })) || [];

    const mapDay = (rows: typeof result.today) => rows?.map(t => ({
      time: t.date,
      course: t.course,
      faculty: t.faculty,
      status: t.status,
    })) || [];

    return NextResponse.json({
      success: true,
      overall,
      records,
      today: mapDay(result.today),
      yesterday: mapDay(result.yesterday),
      dailyClassCounts,
      studentInfo,
    });
  } catch (error) {
    console.error("[Attendance API] Error fetching attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance data" },
      { status: 500 }
    );
  }
}
