import { NextResponse } from "next/server";
import { getCredits } from "@/lib/gitam/glearn";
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

    console.log(`[Credits API] Fetching credits for ${regdno} via glearn`);

    const credits = await getCredits(regdno);

    if (!credits) {
      return NextResponse.json({ success: true, credits: null });
    }

    return NextResponse.json({ success: true, credits });
  } catch (error) {
    console.error("[Credits API] Error fetching credits:", error);
    return NextResponse.json(
      { error: "Failed to fetch credits data" },
      { status: 500 }
    );
  }
}
