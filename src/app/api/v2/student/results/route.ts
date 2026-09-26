import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getResults, getCurrentSemester } from "@/lib/gitam/glearn";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    const userId = session.studentId || session.userId;
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "No student ID found" },
        { status: 400 }
      );
    }

    console.log(`[Results API] Building results for ${userId} from glearn`);

    const [results, profileSemester] = await Promise.all([
      getResults(userId),
      getCurrentSemester(userId).catch(() => null),
    ]);

    return NextResponse.json({
      success: true,
      // The profile knows the semester in progress; results only know the last graded one.
      currentSemester: profileSemester ?? results.currentSemester,
      lastGradedSemester: results.currentSemester,
      latestCgpa: results.latestCgpa,
      // Newest AVAILABLE SGPA - the running semester has none yet, so this is
      // the most recent graded semester's SGPA (null when none exists).
      latestSgpa: results.latestSgpa,
      latestSgpaSemester: results.latestSgpaSemester,
      totalCredits: results.totalCredits,
      gradeDistribution: results.gradeDistribution,
      backlogs: results.backlogs,
      semesters: results.semesters.map((sem) => ({
        semester: sem.semester,
        month: sem.month,
        year: sem.year,
        subjects: sem.subjects,
        // Kept for the dashboard and results summary cards.
        performance: {
          semester: String(sem.semester),
          sgpa: sem.sgpa,
          cgpa: sem.cgpa,
          credits: sem.credits,
        },
      })),
    });
  } catch (error) {
    console.error("[Results API] Error:", error);
    return NextResponse.json({
      success: false,
      error: "Results service unavailable",
      currentSemester: 0,
      lastGradedSemester: 0,
      semesters: [],
      backlogs: [],
      gradeDistribution: [],
      latestCgpa: null,
      latestSgpa: null,
      latestSgpaSemester: null,
      totalCredits: null,
    });
  }
}
