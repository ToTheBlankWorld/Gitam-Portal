import { NextRequest, NextResponse } from "next/server";
import { checkDailySearchLimit, getDailySearchStats } from "@/lib/rate-limit";

/**
 * GET: Check if user can perform a search (rate limit check)
 * Required header: x-user-email
 */
export async function GET(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");

    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 400 }
      );
    }

    const result = await checkDailySearchLimit(userEmail);

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Rate Limit API] Error:", error);
    return NextResponse.json(
      { error: "Failed to check rate limit" },
      { status: 500 }
    );
  }
}

/**
 * GET /stats: Get detailed daily search statistics
 * Required header: x-user-email
 */
export async function POST(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");

    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 400 }
      );
    }

    const stats = await getDailySearchStats(userEmail);

    return NextResponse.json(
      {
        success: true,
        ...stats,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Rate Limit Stats API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch search stats" },
      { status: 500 }
    );
  }
}
