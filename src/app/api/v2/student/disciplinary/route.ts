import { NextResponse } from "next/server";
import { getDisciplinary } from "@/lib/gitam/glearn";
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

    const disciplinary = await getDisciplinary(regdno);

    return NextResponse.json({
      success: true,
      regdno,
      data: disciplinary,
    });
  } catch (error) {
    console.error("[Disciplinary API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch disciplinary records" },
      { status: 500 }
    );
  }
}