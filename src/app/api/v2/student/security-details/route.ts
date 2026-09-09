import { NextResponse } from "next/server";
import { getSecurityDetails } from "@/lib/gitam/glearn";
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

    const security = await getSecurityDetails(regdno);

    return NextResponse.json({
      success: true,
      regdno,
      data: security,
    });
  } catch (error) {
    console.error("[Security Details API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch security details" },
      { status: 500 }
    );
  }
}