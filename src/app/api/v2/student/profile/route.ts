import { NextResponse } from "next/server";
import { getProfile } from "@/lib/gitam/mobile-api";
import { getSession } from "@/lib/session";
import { logSearchHistoryServer } from "@/lib/search-history-server";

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

    console.log(`[API] Fetching profile for ${regdno} via Mobile API`);
    
    // getProfile now returns a single ProfileResponse or null
    const profile = await getProfile(regdno);
    
    let profileName = profile?.name || session.studentName || "Student";

    // Log the search and check rate limit BEFORE returning profile
    const userEmail = (session.email || session.userEmail || "").toLowerCase();
    if (userEmail && userEmail.includes("@")) {
      console.log(`🔍 [Auto-Log] Logging search: ${regdno} by ${userEmail}`);
      try {
        const logSuccess = await logSearchHistoryServer(userEmail, regdno, profileName);
        if (!logSuccess) {
          console.warn(`⚠️  [Auto-Log] Search blocked by rate limit for ${userEmail}`);
          return NextResponse.json({
            success: false,
            error: "Daily search limit reached (5 per day). Try again tomorrow!",
            code: "RATE_LIMIT_EXCEEDED"
          }, { status: 429 });
        }
      } catch (err) {
        console.error("[API] Background logging error:", err);
      }
    } else {
      console.warn(`⚠️  [Auto-Log] Email not found in session for ${regdno}`);
    }
    
    if (!profile) {
      return NextResponse.json({
        success: true,
        profile: {
          registrationNumber: regdno,
          name: profileName,
          photoUrl: `/api/student/photo?regdno=${regdno}`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      profile: {
        registrationNumber: profile.regdno,
        name: profile.name,
        email: profile.emailid,
        mobile: profile.mobile,
        parentMobile: profile.parent_mobile,
        fatherName: profile.father_name,
        gender: profile.gender,
        nationality: profile.nationality,
        religion: profile.religion,
        aadhar: profile.aadhaR_NO,
        campus: profile.campus,
        college: profile.collegE_CODE,
        degree: profile.degree_code,
        course: profile.course_code,
        branch: profile.branch_code,
        department: profile.dept_code,
        batch: profile.batch,
        semester: profile.curr_sem,
        section: profile.section,
        classDetails: profile.class_details,
        city: profile.city,
        state: profile.state,
        pincode: profile.pincode,
        photoUrl: `/api/student/photo?regdno=${profile.regdno}`,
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
