import { NextResponse } from "next/server";
import { getResidence } from "@/lib/gitam/glearn";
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

    const residence = await getResidence(regdno);

    return NextResponse.json({
      success: true,
      regdno,
      data: residence,
    });
  } catch (error) {
    console.error("[Residence API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch residence details" },
      { status: 500 }
    );
  }
}