import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getProfile } from "@/lib/gitam/mobile-api";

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

    console.log(`[Results API] Calling swift-handler edge function for ${userId}`);

    // Fetch student profile to get the actual current semester
    let actualCurrentSemester: number | null = null;
    try {
      const profile = await getProfile(userId);
      if (profile?.curr_sem) {
        actualCurrentSemester = parseInt(profile.curr_sem, 10);
        console.log(`[Results API] Got actual current semester from profile: ${actualCurrentSemester}`);
      }
    } catch (error) {
      console.error(`[Results API] Error fetching profile for semester info:`, error);
      // Continue without profile data
    }

    // Extract project ID from InsForge URL (e.g., y3hgvyb8 from https://y3hgvyb8.ap-southeast.insforge.app)
    const projectId = INSFORGE_URL?.match(/^https:\/\/([a-z0-9]+)/)?.[1];
    
    if (!projectId) {
      throw new Error("Could not extract project ID from INSFORGE_URL");
    }

    // Use functions.insforge.app endpoint
    const functionUrl = `https://${projectId}.functions.insforge.app/swift-handler?regdno=${userId}`;
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    
    const response = await fetch(functionUrl, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${INSFORGE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });

    clearTimeout(timeout);
    console.log(`[Results API] Edge function responded with status ${response.status}`);

    const data = await response.json();
    console.log(`[Results API] Successfully fetched results for ${userId}`);
    
    // Override currentSemester with the actual value from profile if available
    if (actualCurrentSemester && data.success) {
      console.log(`[Results API] Overriding currentSemester from ${data.currentSemester} to ${actualCurrentSemester}`);
      data.currentSemester = actualCurrentSemester;
    }
    
    return NextResponse.json(data);
  } catch (error) {
    console.error("[Results API] Edge function error:", error);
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
  }
}
