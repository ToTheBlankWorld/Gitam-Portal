import { NextResponse } from "next/server";
import { getTimetable, getTodayClasses } from "@/lib/gitam/mobile-api";
import { getProfile } from "@/lib/gitam/glearn";
import { getSession } from "@/lib/session";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

// Timeslot strings look like "Slot: 09:00 to 09:50 ...".
const slotTime = (raw?: string) =>
  raw?.match(/Slot: (\d{2}:\d{2} to \d{2}:\d{2})/)?.[1] || raw;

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

    console.log(`[Timetable API] Fetching timetable for ${regdno}`);

    const profile = await getProfile(regdno);
    const studentInfo = {
      name: profile?.name || "",
      regdno: profile?.regdno || regdno,
      campus: profile?.campus || "",
      branch: profile?.branch || "",
      semester: profile?.semester || "",
    };

    // Timetable still comes from the legacy batch edge function.
    let result: Awaited<ReturnType<typeof getTimetable>>;
    try {
      result = await getTimetable(regdno);
    } catch (error) {
      console.warn(`[Timetable API] Upstream unavailable: ${error instanceof Error ? error.message : error}`);
      return NextResponse.json({
        success: false,
        unavailable: true,
        error: "Timetable service is temporarily unavailable",
        weeklySchedule: {},
        todayClasses: [],
        studentInfo,
      });
    }

    const mapSlot = (slot: any) => ({
      time: slotTime(slot.timeslots),
      courseCode: slot.subjecT_CODE,
      courseName: slot.subject_name?.trim(),
      faculty: slot.emp_name?.trim(),
      room: slot.roomno,
      building: slot.building_name,
    });

    const weeklySchedule: Record<string, ReturnType<typeof mapSlot>[]> = {};
    for (const day of DAYS) {
      const slots = (result as Record<string, any>)[day] || [];
      weeklySchedule[day.charAt(0).toUpperCase() + day.slice(1)] = slots.map(mapSlot);
    }

    return NextResponse.json({
      success: true,
      weeklySchedule,
      todayClasses: getTodayClasses(result).map(mapSlot),
      studentInfo,
    });
  } catch (error) {
    console.error("[Timetable API] Error fetching timetable:", error);
    return NextResponse.json(
      { error: "Failed to fetch timetable data" },
      { status: 500 }
    );
  }
}
