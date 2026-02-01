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
        semesters: [],
      });
    }

    // Group courses into current semester
    return NextResponse.json({
      success: true,
      semesters: [{
        semester: 1,
        courses: result.courses.map(c => ({
          courseCode: c["Course Code"],
          courseName: c["Course Title"],
          courseType: c.Type,
          category: c.Category,
          audit: "No",
          credits: parseInt(c.Credits) || 0,
        })),
      }],
    });
  } catch (error) {
    console.error("[API] Error fetching course structure:", error);
    return NextResponse.json(
      { error: "Failed to fetch course data" },
      { status: 500 }
    );
  }
}
