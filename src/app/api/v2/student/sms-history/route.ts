import { NextResponse, NextRequest } from "next/server";
import { getSMSHistory } from "@/lib/gitam/mobile-api";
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

    const semester = parseInt(request.nextUrl.searchParams.get("semester") || "6", 10);

    const messages = await getSMSHistory(regdno, semester);

    return NextResponse.json({
      success: true,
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

