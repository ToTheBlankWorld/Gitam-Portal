import { NextResponse } from "next/server";
import { GAPIAcademicTrackData, gapiAuthenticatedRequest } from "@/lib/gitam/gapi";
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

    try {
      const result = await gapiAuthenticatedRequest<GAPIAcademicTrackData>(
        "/api/academic-track",
        credentials
      );

      if (!result.success || !result.semesters) {
        return NextResponse.json({
          success: true,
          gradeCards: [],
          cgpa: 0,
          sgpaHistory: [],
        });
      }

      return NextResponse.json({
        success: true,
        gradeCards: result.semesters.map((sem, index) => ({
          semester: index + 1,
          sgpa: parseFloat(sem.cgpa) || 0,
          creditsEarned: sem.courses.reduce((sum, c) => sum + (parseInt(c.credits) || 0), 0),
          subjects: sem.courses.map(sub => ({
            courseCode: sub.code,
            courseName: sub.name,
            credits: parseInt(sub.credits) || 0,
            grade: sub.final_grade,
            gradePoints: 0,
          })),
        })),
        cgpa: parseFloat(result.overall_cgpa || '0'),
        sgpaHistory: result.semesters.map((sem, index) => ({
          semester: index + 1,
          sgpa: parseFloat(sem.cgpa) || 0,
          credits: sem.courses.reduce((sum, c) => sum + (parseInt(c.credits) || 0), 0),
        })),
      });
    } catch (gapiError) {
      // GAPI failed - return empty data with flag indicating service unavailable
      console.error("[API] GAPI error for results:", gapiError);
      return NextResponse.json({
        success: true,
        gradeCards: [],
        cgpa: 0,
        sgpaHistory: [],
        serviceUnavailable: true,
        message: "Results service temporarily unavailable. Please try again later.",
      });
    }
  } catch (error) {
    console.error("[API] Error fetching results:", error);
    return NextResponse.json(
      { error: "Failed to fetch results data" },
      { status: 500 }
    );
  }
}
