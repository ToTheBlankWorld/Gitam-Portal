import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getProfile, getTimetable } from "@/lib/gitam/mobile-api";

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

    // Fetch timetable to build course code -> subject name mapping for sem6+ enrichment
    let courseCodeMap = new Map<string, string>();
    try {
      const timetable = await getTimetable(userId);
      const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      for (const day of days) {
        const slots = (timetable as any)[day] || [];
        for (const slot of slots) {
          courseCodeMap.set(slot.subjecT_CODE, slot.subject_name);
        }
      }
      console.log(`[Results API] Built course code map with ${courseCodeMap.size} courses`);
    } catch (error) {
      console.error(`[Results API] Error fetching timetable for enrichment:`, error);
      // Continue without timetable enrichment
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
    console.log(`[Results API] sem5Plus count:`, data.sem5Plus?.length || 0);
    if (data.sem5Plus?.length > 0) {
      console.log(`[Results API] sem5Plus semesters:`, data.sem5Plus.map((s: any) => s.semester));
    }

    // Fetch semester 6+ directly from GITAM API if not in response
    try {
      const sem6Response = await fetch(`https://glearn.gitam.edu/Student/Student_assessement?regdno=${userId}`, {
        method: "GET",
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      const sem6Data = sem6Response.ok ? await sem6Response.json() : [];

      if (Array.isArray(sem6Data)) {
        const sem6Items = sem6Data.filter((item: any) => parseInt(item.semester || "0") >= 6);
        if (sem6Items.length > 0) {
          console.log(`[Results API] Found ${sem6Items.length} semester 6+ items from direct GITAM fetch`);
          console.log(`[Results API] Sample sem6 item:`, JSON.stringify(sem6Items[0], null, 2));

          // Parse and add to sem5Plus if not already there
          if (!Array.isArray(data.sem5Plus)) data.sem5Plus = [];

          // Group by semester
          const semesterMap = new Map();
          for (const item of sem6Items) {
            const sem = parseInt(item.semester || "0");
            if (sem < 6) continue; // Only semester 6+

            if (!semesterMap.has(sem)) {
              semesterMap.set(sem, {
                subjects: new Map(),
                sgpa: item.sgpa || "",
                cgpa: item.cgpa || "",
                credits: item.sem_credits || "",
                items: []
              });
            }

            const semData = semesterMap.get(sem);
            semData.items.push(item);
            const code = item.subjectcode;

            // Enrich subject name from timetable if available, otherwise use from API
            const enrichedSubjectName = courseCodeMap.get(code) || item.subjectname || code;

            if (!semData.subjects.has(code)) {
              semData.subjects.set(code, {
                subject: enrichedSubjectName,
                code: code,
                grade: item.grade || "",
                credits: item.subject_credits || "",
                marks: item.marks || "",
                internalGrade: item.internal_grade || item.InternalGrade || "",
                internalMarks: item.marks || "", // Use marks for internal
                s1Marks: item.assestype === "S1" || item.assesmenttype === "S1" ? (item.marks || "") : "",
                s1Grade: item.assestype === "S1" || item.assesmenttype === "S1" ? (item.grade || "") : "",
                s2Marks: item.assestype === "S2" || item.assesmenttype === "S2" ? (item.marks || "") : "",
                s2Grade: item.assestype === "S2" || item.assesmenttype === "S2" ? (item.grade || "") : "",
                assestype: item.assestype || item.assesmenttype || "",
              });
            }
          }

          // Add missing semesters to sem5Plus
          for (const [semester, semData] of semesterMap.entries()) {
            const exists = data.sem5Plus.some((s: any) => s.semester === semester);
            if (!exists && semData.subjects.size > 0) {
              const externalMarks = Array.from(semData.subjects.values()).map((s: any) => ({
                subject: s.subject,
                code: s.code,
                credits: s.credits,
                type: s.assestype || "",
                category: "",
                marks: s.marks || "",
                grade: s.grade || "",
                s1Marks: s.s1Marks || "",
                s1Grade: s.s1Grade || "",
                s2Marks: s.s2Marks || "",
                s2Grade: s.s2Grade || "",
              }));

              const internalMarks = Array.from(semData.subjects.values()).map((s: any) => ({
                subject: s.subject,
                code: s.code,
                credits: s.credits,
                internalMarks: s.internalMarks || "",
                internalGrade: s.internalGrade || s.grade || "",
              }));

              data.sem5Plus.push({
                semester,
                internal: internalMarks,
                external: externalMarks,
                performance: {
                  semester: semester.toString(),
                  sgpa: semData.sgpa || "",
                  cgpa: semData.cgpa || "",
                  credits: semData.credits || "",
                },
              });
              console.log(`[Results API] Added semester ${semester} to response with ${semData.subjects.size} subjects`);
            }
          }
        }
      }
    } catch (err) {
      console.error(`[Results API] Error fetching sem6+ from GITAM:`, err);
    }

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
