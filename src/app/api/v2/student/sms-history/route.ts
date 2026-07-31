import { NextResponse, NextRequest } from "next/server";
import { getSMSHistory, getCurrentSemester } from "@/lib/gitam/glearn";
import { getSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const regdno = session.studentId || session.userId;
    if (!regdno) {
      return NextResponse.json({ error: "No student ID found" }, { status: 400 });
    }

    // Default to the student's actual current semester rather than a hardcoded one.
    const requested = parseInt(request.nextUrl.searchParams.get("semester") || "", 10);
    const semester = Number.isFinite(requested) && requested > 0
      ? requested
      : (await getCurrentSemester(regdno)) ?? 1;

    const messages = await getSMSHistory(regdno, semester);

    return NextResponse.json({
      success: true,
      semester,
      data: messages,
    });
  } catch (error) {
    console.error("[SMS History API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch SMS history" },
      { status: 500 }
    );
  }
}
