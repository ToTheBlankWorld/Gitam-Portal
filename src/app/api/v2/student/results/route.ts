import { NextRequest, NextResponse } from "next/server";
import { getResultsData } from "./local-handler";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function GET(request: NextRequest) {
  try {
    // Get userId from cookies
    const userId = request.cookies.get("chitti_user")?.value;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Not authenticated" },
        { status: 401 }
      );
    }

    // Try to use Supabase edge function first
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      try {
        const edgeFunctionUrl = `${SUPABASE_URL}/functions/v1/swift-handler?userId=${userId}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        
        const response = await fetch(edgeFunctionUrl, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
          },
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          const data = await response.json();
          return NextResponse.json(data);
        }
      } catch (error) {
        console.warn("[Results API] Edge function unavailable, using local handler");
      }
    }

    // Fallback to local handler (for development/testing)
    const data = await getResultsData(userId);
    return NextResponse.json(data);

  } catch (error) {
    console.error("[Results API] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
