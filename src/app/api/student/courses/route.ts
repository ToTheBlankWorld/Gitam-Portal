import { NextResponse } from "next/server";
import { getCourses, getCurrentSemester } from "@/lib/gitam/glearn";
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

    console.log(`[Courses API] Fetching course data for ${regdno} via glearn`);

    const [semesters, currentSemester] = await Promise.all([
      getCourses(regdno),
      getCurrentSemester(regdno),
    ]);

    return NextResponse.json({
      success: true,
      currentSemester,
      semesters: semesters.map((sem) => ({
        semester: sem.semester,
        isRegular: sem.isRegular,
        totalCredits: sem.totalCredits,
        courses: sem.courses.map((c) => ({
          courseCode: c.courseCode,
          courseName: c.courseName,
          courseType: c.courseType,
          category: c.category,
          audit: c.countsForCredit ? "No" : "Yes",
          credits: c.credits,
          section: c.section,
        })),
      })),
    });
  } catch (error) {
    console.error("[Courses API] Error fetching course data:", error);
    return NextResponse.json(
      { error: "Failed to fetch course data" },
      { status: 500 }
    );
  }
}
