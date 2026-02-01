import { NextResponse } from "next/server";
import { getTimetable, getTodayClasses } from "@/lib/gitam/mobile-api";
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

    console.log(`[API] Fetching timetable for ${regdno} via Mobile API`);
    const result = await getTimetable(regdno);

    // Build weekly schedule
    const weeklySchedule: Record<string, Array<{
      time: string;
      courseCode: string;
      courseName: string;
      faculty: string;
      room: string;
      building: string;
    }>> = {};

    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    
    for (const day of days) {
      const slots = (result as Record<string, any>)[day] || [];
      weeklySchedule[day.charAt(0).toUpperCase() + day.slice(1)] = slots.map((slot: any) => ({
        time: slot.timeslots?.match(/Slot: (\d{2}:\d{2} to \d{2}:\d{2})/)?.[1] || slot.timeslots,
        courseCode: slot.subjecT_CODE,
        courseName: slot.subject_name?.trim(),
        faculty: slot.emp_name?.trim(),
        room: slot.roomno,
        building: slot.building_name,
      }));
    }

    // Get today's classes
    const todayClasses = getTodayClasses(result);

    return NextResponse.json({
      success: true,
      weeklySchedule,
      todayClasses: todayClasses.map(slot => ({
        time: slot.timeslots?.match(/Slot: (\d{2}:\d{2} to \d{2}:\d{2})/)?.[1] || slot.timeslots,
        courseCode: slot.subjecT_CODE,
        courseName: slot.subject_name?.trim(),
        faculty: slot.emp_name?.trim(),
        room: slot.roomno,
        building: slot.building_name,
      })),
      studentInfo: {
        name: result.name,
        regdno: result.regdno,
        campus: result.campus,
        branch: result.branch,
        semester: result.semester,
      },
    });
  } catch (error) {
    console.error("[API] Error fetching timetable:", error);
    return NextResponse.json(
      { error: "Failed to fetch timetable data" },
      { status: 500 }
    );
  }
}
