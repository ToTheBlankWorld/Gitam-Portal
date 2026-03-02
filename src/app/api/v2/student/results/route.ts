import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

const INSFORGE_URL = process.env.NEXT_PUBLIC_INSFORGE_URL;
const INSFORGE_ANON_KEY = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY;

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    const userId = session.studentId || session.userId;
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "No student ID found" },
        { status: 400 }
      );
    }

    // Call InsForge edge function for results
    if (INSFORGE_URL && INSFORGE_ANON_KEY) {
      try {
        const edgeFunctionUrl = `${INSFORGE_URL}/functions/swift-handler?userId=${userId}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        
        const response = await fetch(edgeFunctionUrl, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${INSFORGE_ANON_KEY}`,
            "Content-Type": "application/json",
          },
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          const data = await response.json();
          return NextResponse.json(data);
        } else {
          console.warn(`[Results API] Edge function returned ${response.status}`);
        }
      } catch (error) {
        console.warn("[Results API] Edge function error:", error);
      }
    }

    // Fallback response
    return NextResponse.json({
      success: false,
      error: "Results service unavailable",
      currentSemester: 0,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    });

  } catch (error) {
    console.error("[Results API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
