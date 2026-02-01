import { NextResponse } from "next/server";
import { getAllStudentData, getTodayClasses, getOverallAttendance, getTotalFeesPaid } from "@/lib/gitam/mobile-api";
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

    console.log(`[API] Fetching all dashboard data for ${regdno} via Mobile API`);
    const startTime = Date.now();
    
    const data = await getAllStudentData(regdno);
    
    const elapsed = Date.now() - startTime;
    console.log(`[API] Dashboard data fetched in ${elapsed}ms (server: ${data.elapsed})`);

    // Build response
    const response: Record<string, unknown> = {
      success: true,
      fetchedAt: data.fetchedAt,
      elapsed: `${elapsed}ms`,
      serverElapsed: data.elapsed,
    };

    // Quick stats for dashboard cards
    response.quickStats = {
      attendance: data.attendance ? getOverallAttendance(data.attendance) : null,
      classesToday: data.timetable ? getTodayClasses(data.timetable).length : 0,
      totalFeesPaid: data.fees ? getTotalFeesPaid(data.fees) : null,
    };

    // Student info from profile or timetable
    if (data.profile) {
      response.student = {
        name: data.profile.name,
        regdno: data.profile.regdno,
        email: data.profile.emailid,
        campus: data.profile.campus,
        branch: data.profile.branch_code,
        semester: data.profile.curr_sem,
        batch: data.profile.batch,
        photoUrl: `https://doeresults.gitam.edu/photo/img.aspx?id=${data.profile.regdno}`,
      };
    } else if (data.timetable) {
      response.student = {
        name: data.timetable.name,
        regdno: data.timetable.regdno,
        campus: data.timetable.campus,
        branch: data.timetable.branch,
        semester: data.timetable.semester || data.timetable.curr_sem,
        batch: data.timetable.batch,
        photoUrl: `https://doeresults.gitam.edu/photo/img.aspx?id=${data.timetable.regdno}`,
      };
    }

    // Today's classes from timetable
    if (data.timetable) {
      const todayClasses = getTodayClasses(data.timetable);
      response.todayClasses = todayClasses.map(slot => ({
        time: slot.timeslots?.match(/Slot: (\d{2}:\d{2} to \d{2}:\d{2})/)?.[1] || slot.timeslots,
        courseCode: slot.subjecT_CODE,
        courseName: slot.subject_name?.trim(),
        faculty: slot.emp_name?.trim(),
        room: slot.roomno,
        building: slot.building_name,
      }));
    }

    // Attendance breakdown (semester-wise)
    if (data.attendance?.sem && Array.isArray(data.attendance.sem)) {
      response.attendanceBreakdown = data.attendance.sem.map(r => ({
        courseCode: r.coursecode,
        courseName: r.coursename,
        percentage: parseFloat(r.percentage) || 0,
      }));
    }

    // Today's attendance
    if (data.attendance?.today && Array.isArray(data.attendance.today)) {
      response.todayAttendance = data.attendance.today.map(t => ({
        time: t.date,
        course: t.course,
        faculty: t.faculty,
        status: t.status,
      }));
    }

    // Fee summary
    if (data.fees) {
      const totalPaid = getTotalFeesPaid(data.fees);
      const allTransactions = [
        ...(data.fees.tuition || []),
        ...(data.fees.hostel || []),
        ...(data.fees.evaluation || []),
        ...(data.fees.others || []),
      ];
      response.feesSummary = {
        totalPaid,
        recentTransactions: allTransactions
          .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime())
          .slice(0, 5)
          .map(t => ({
            id: t.transaction_ID,
            date: t.payment_date,
            amount: parseInt(t.total_fare) || 0,
            type: t.fee_type,
          })),
      };
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("[API] Error fetching dashboard data:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}
