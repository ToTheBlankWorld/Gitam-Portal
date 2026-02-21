import { NextRequest, NextResponse } from "next/server";
import { GAPIProfileData, getStudentPhotoUrl, gapiAuthenticatedRequest } from "@/lib/gitam/gapi";
import { getSession, getCredentials } from "@/lib/session";
import { logSearchHistoryServer } from "@/lib/search-history-server";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const credentials = getCredentials(session);
    
    // Get regdno from query parameter or use current user's
    const searchRegdno = request.nextUrl.searchParams.get("regdno");
    const targetRegdno = searchRegdno || session.studentId || session.userId;
    const userEmail = (session.email || session.userEmail || "").toLowerCase();

    // If searching for another student, log the search
    if (searchRegdno && userEmail && userEmail.includes("@")) {
      try {
        const logSuccess = await logSearchHistoryServer(userEmail, searchRegdno);
        if (!logSuccess) {
          return NextResponse.json({
            success: false,
            error: "Daily search limit reached (5 per day). Try again tomorrow!",
            code: "RATE_LIMIT_EXCEEDED"
          }, { status: 429 });
        }
      } catch (err) {
        console.error("[Search] Background logging error:", err);
      }
    }
    
    // Only try to fetch profile if we have credentials
    if (credentials) {
      try {
        const result = await gapiAuthenticatedRequest<GAPIProfileData>(
          "/api/profile",
          credentials
        );

        if (result.success && result.data) {
          return NextResponse.json({
            success: true,
            profile: {
              registrationNumber: result.data.regdno,
              name: result.data.name,
              campus: result.data.campus,
              college: result.data.college,
              batch: result.data.batch,
              degree: result.data.degree,
              courseCode: result.data.course_code,
              program: result.data.program,
              branch: result.data.branch,
              className: result.data.class_name,
              section: result.data.section,
              semester: result.data.semester,
              email: result.data.email,
              mobile: result.data.mobile,
              parentMobile: result.data.parent_mobile,
              gender: result.data.gender,
              apaarId: result.data.apaar_id,
              photoUrl: getStudentPhotoUrl(result.data.regdno),
            },
          });
        }
      } catch {
        // Profile API often fails - fall back to session data
      }
    }

    // Fallback to basic session data
    return NextResponse.json({
      success: true,
      profile: {
        registrationNumber: session.userId,
        name: session.studentName,
        photoUrl: getStudentPhotoUrl(session.userId),
      },
    });
  } catch (error) {
    console.error("[API] Error fetching profile:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile data" },
      { status: 500 }
    );
  }
}
