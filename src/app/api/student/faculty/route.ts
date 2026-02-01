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

    // Get faculty from timetable data
    const result = await gapiAuthenticatedRequest<GAPITimetableData>(
      "/api/timetable",
      credentials
    );

    if (!result.success || !result.courses) {
      return NextResponse.json({
        success: true,
        faculty: [],
      });
    }

    // Extract unique faculty from courses
    const facultyMap = new Map<string, { name: string; courses: string[] }>();
    result.courses.forEach(course => {
      if (course.Instructor) {
        const existing = facultyMap.get(course.Instructor);
        if (existing) {
          existing.courses.push(course["Course Title"]);
        } else {
          facultyMap.set(course.Instructor, {
            name: course.Instructor,
            courses: [course["Course Title"]],
          });
        }
      }
    });

    const faculty = Array.from(facultyMap.entries()).map(([name, data]) => ({
      name,
      employeeId: "",
      designation: "Faculty",
      department: "",
      courses: data.courses,
      photoUrl: null,
    }));

    return NextResponse.json({
      success: true,
      faculty,
    });
  } catch (error) {
    console.error("[API] Error fetching faculty:", error);
    return NextResponse.json(
      { error: "Failed to fetch faculty data" },
      { status: 500 }
    );
  }
}
