import { NextResponse } from "next/server";
import { getFees, getTotalFeesPaid, getTimetable } from "@/lib/gitam/mobile-api";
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

    console.log(`[API] Fetching fees for ${regdno} via Mobile API`);
    
    // getFees returns FeesResponse with tuition/hostel/evaluation/others
    const result = await getFees(regdno);
    const timetable = await getTimetable(regdno);

    // Calculate totals
    const tuitionTotal = result.tuition?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
    const hostelTotal = result.hostel?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
    const evaluationTotal = result.evaluation?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
    const othersTotal = result.others?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
    const totalPaid = getTotalFeesPaid(result);

    // Map transactions by category
    const mapTransactions = (txns: typeof result.tuition) => txns?.map(t => ({
      id: t.transaction_ID,
      date: t.payment_date,
      amount: parseInt(t.total_fare) || 0,
      type: t.fee_type,
    })) || [];

    return NextResponse.json({
      success: true,
      totalPaid,
      breakdown: {
        tuition: tuitionTotal,
        hostel: hostelTotal,
        evaluation: evaluationTotal,
        others: othersTotal,
      },
      transactions: {
        tuition: mapTransactions(result.tuition),
        hostel: mapTransactions(result.hostel),
        evaluation: mapTransactions(result.evaluation),
        others: mapTransactions(result.others),
      },
      studentInfo: {
        name: timetable.name,
        regdno: timetable.regdno,
        campus: timetable.campus,
        branch: timetable.branch,
        semester: timetable.semester || timetable.curr_sem,
      },
    });
  } catch (error) {
    console.error("[API] Error fetching fees:", error);
    return NextResponse.json(
      { error: "Failed to fetch fees data" },
      { status: 500 }
    );
  }
}
