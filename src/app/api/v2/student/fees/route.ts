import { NextResponse } from "next/server";
import { getFees, getProfile } from "@/lib/gitam/glearn";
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

    console.log(`[Fees API] Fetching fees for ${regdno} via glearn`);

    const [fees, profile] = await Promise.all([getFees(regdno), getProfile(regdno)]);

    const mapTransactions = (txns: typeof fees.tuition) =>
      txns.map((t) => ({
        id: t.transactionId,
        challanNo: t.challanNo,
        date: t.date,
        amount: t.amount,
        type: t.description,
      }));

    return NextResponse.json({
      success: true,
      totalPaid: fees.totals.total,
      breakdown: {
        tuition: fees.totals.tuition,
        hostel: fees.totals.hostel,
        evaluation: fees.totals.evaluation,
        others: fees.totals.others,
      },
      transactions: {
        tuition: mapTransactions(fees.tuition),
        hostel: mapTransactions(fees.hostel),
        evaluation: mapTransactions(fees.evaluation),
        others: mapTransactions(fees.others),
      },
      studentInfo: {
        name: profile?.name || "",
        regdno: profile?.regdno || regdno,
        campus: profile?.campus || "",
        branch: profile?.branch || "",
        semester: profile?.semester || "",
      },
    });
  } catch (error) {
    console.error("[Fees API] Error fetching fees:", error);
    return NextResponse.json(
      { error: "Failed to fetch fees data" },
      { status: 500 }
    );
  }
}
