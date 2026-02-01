import { NextResponse } from "next/server";
import { GAPIAttendanceData, gapiAuthenticatedRequest } from "@/lib/gitam/gapi";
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

    // Atomic login + API call to avoid session expiry
    const result = await gapiAuthenticatedRequest<GAPIAttendanceData>(
      "/api/attendance",
      credentials,
      { filter: "semester" }
    );

    if (!result.success || !result.attendance) {
      return NextResponse.json({
        success: true,
        overall: 0,
        records: [],
      });
    }

    // Parse percentage strings (e.g., "41.67%" -> 41.67)
    const parsePercentage = (p: string) => parseFloat(p.replace('%', '')) || 0;

    return NextResponse.json({
      success: true,
      overall: parseFloat(result.overall_percentage || '0'),
      records: result.attendance.map(r => ({
        courseCode: r.course_code,
        courseName: r.course_name,
        totalClasses: 0,
        present: 0,
        absent: 0,
        percentage: parsePercentage(r.percentage),
      })),
    });
  } catch (error) {
    console.error("[API] Error fetching attendance:", error);
    return NextResponse.json(
      { error: "Failed to fetch attendance data" },
      { status: 500 }
    );
  }
}
