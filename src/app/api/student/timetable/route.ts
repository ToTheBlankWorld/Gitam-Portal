import { NextResponse } from "next/server";
import { GAPITimetableData, gapiAuthenticatedRequest } from "@/lib/gitam/gapi";
import { getSession, getCredentials } from "@/lib/session";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const credentials = getCredentials(session);
    if (!credentials) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    const result = await gapiAuthenticatedRequest<GAPITimetableData>(
      "/api/timetable",
      credentials
    );

    if (!result.success || !result.courses) {
      return NextResponse.json({
        success: true,
        weeklySchedule: [],
        courseDetails: [],
      });
    }

    // Parse schedule strings to extract day/time slots
    // Schedule format: "Tuesday: 08:00:00 - 08:50:00Tuesday: 09:00:00 - 09:50:00"
    const parseSchedule = (schedule: string) => {
      const slots: Array<{day: string; time: string}> = [];
      const regex = /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):\s*(\d{2}:\d{2}:\d{2})\s*-\s*(\d{2}:\d{2}:\d{2})/g;
      let match;
      while ((match = regex.exec(schedule)) !== null) {
        const startTime = match[2].substring(0, 5);
        const endTime = match[3].substring(0, 5);
        slots.push({
          day: match[1],
          time: `${startTime} to ${endTime}`,
        });
      }
      return slots;
    };

    // Build weekly schedule from courses
    const dayMap = new Map<string, Array<{time: string; courseCode: string; courseName: string; faculty: string; room: string}>>();
    
    result.courses.forEach(course => {
      const slots = parseSchedule(course.Schedule || '');
      slots.forEach(slot => {
        if (!dayMap.has(slot.day)) {
          dayMap.set(slot.day, []);
        }
        dayMap.get(slot.day)!.push({
          time: slot.time,
          courseCode: course["Course Code"],
          courseName: course["Course Title"],
          faculty: course.Instructor,
          room: course.Room,
        });
      });
    });

    // Sort slots by time within each day
    const weeklySchedule = Array.from(dayMap.entries()).map(([day, slots]) => ({
      day,
      slots: slots.sort((a, b) => a.time.localeCompare(b.time)),
    }));

    return NextResponse.json({
      success: true,
      weeklySchedule,
      courseDetails: result.courses.map(c => ({
        courseCode: c["Course Code"],
        courseName: c["Course Title"],
        credits: parseInt(c.Credits) || 0,
        type: c.Type,
        category: c.Category,
        instructor: c.Instructor,
        room: c.Room,
        schedule: c.Schedule,
      })),
    });
  } catch (error) {
    console.error("[API] Error fetching timetable:", error);
    return NextResponse.json(
      { error: "Failed to fetch timetable data" },
      { status: 500 }
    );
  }
}
