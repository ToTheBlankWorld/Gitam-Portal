import { NextResponse } from "next/server";
import { getAllStudentData, getTodayClasses, getOverallAttendance } from "@/lib/gitam/mobile-api";
import { getProfile, getFees, getPhotoUrl } from "@/lib/gitam/glearn";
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

    console.log(`[Dashboard API] Fetching dashboard data for ${regdno}`);
    const startTime = Date.now();

    // Profile and fees come from glearn. Timetable/attendance still come from the
    // legacy batch edge function, which may be down - degrade instead of failing.
    const [profile, fees, legacy] = await Promise.all([
      getProfile(regdno),
      getFees(regdno),
      getAllStudentData(regdno).catch((error) => {
        console.warn(`[Dashboard API] Timetable/attendance unavailable: ${error instanceof Error ? error.message : error}`);
        return null;
      }),
    ]);

    const elapsed = Date.now() - startTime;

    const response: Record<string, unknown> = {
      success: true,
      fetchedAt: new Date().toISOString(),
      elapsed: `${elapsed}ms`,
      // Signals to the UI that live class/attendance data could not be loaded.
      scheduleUnavailable: !legacy,
    };

    const todayClasses = legacy?.timetable ? getTodayClasses(legacy.timetable) : [];

    response.quickStats = {
      attendance: legacy?.attendance ? getOverallAttendance(legacy.attendance) : null,
      classesToday: todayClasses.length,
      totalFeesPaid: fees.totals.total,
    };

    if (profile) {
      response.student = {
        name: profile.name,
        regdno: profile.regdno,
        email: profile.email,
        campus: profile.campus,
        branch: profile.branch,
        semester: profile.semester,
        photoUrl: getPhotoUrl(profile.regdno),
      };
    }

    if (legacy?.timetable) {
      response.todayClasses = todayClasses.map((slot) => ({
        time: slot.timeslots?.match(/Slot: (\d{2}:\d{2} to \d{2}:\d{2})/)?.[1] || slot.timeslots,
        courseCode: slot.subjecT_CODE,
        courseName: slot.subject_name?.trim(),
        faculty: slot.emp_name?.trim(),
        room: slot.roomno,
        building: slot.building_name,
      }));
    }

    if (Array.isArray(legacy?.attendance?.sem)) {
      response.attendanceBreakdown = legacy.attendance.sem.map((r) => ({
        courseCode: r.coursecode,
        courseName: r.coursename,
        percentage: parseFloat(r.percentage) || 0,
      }));
    }

    if (Array.isArray(legacy?.attendance?.today)) {
      response.todayAttendance = legacy.attendance.today.map((t) => ({
        time: t.date,
        course: t.course,
        faculty: t.faculty,
        status: t.status,
      }));
    }

    const allTransactions = [...fees.tuition, ...fees.evaluation, ...fees.others];
    response.feesSummary = {
      totalPaid: fees.totals.total,
      recentTransactions: allTransactions
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
        .slice(0, 5)
        .map((t) => ({
          id: t.transactionId,
          date: t.date,
          amount: t.amount,
          type: t.description,
        })),
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[Dashboard API] Error fetching dashboard data:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}
