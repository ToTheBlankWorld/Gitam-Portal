import { NextRequest, NextResponse } from "next/server";
import { GAPIProfileData, getStudentPhotoUrl, gapiAuthenticatedRequest } from "@/lib/gitam/gapi";
import { getCredits } from "@/lib/gitam/glearn";
import { getSession, getCredentials } from "@/lib/session";
import { logSearchHistoryServer } from "@/lib/search-history-server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { getUserRole } from "@/lib/roles";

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

    // Check if any registration (including own) is protected
    if (searchRegdno) {
      try {
        console.log(`[DEBUG v1] Starting protection check for regdno: ${searchRegdno}`);
        const insforge = createInsForgeServiceClient();
        console.log(`[DEBUG v1] InsForge client created`);
        
        const { data: protectionData, error: protectionError } = await insforge.database
          .from("protection_list")
          .select("id, protection_message, owner_email")
          .eq("registration_number", searchRegdno)
          .single();

        console.log(`[DEBUG v1] Protection query result - data: ${JSON.stringify(protectionData)}, error: ${JSON.stringify(protectionError)}`);

        if (protectionData) {
          console.log(`[DEBUG v1] Protection data found! ID: ${protectionData.id}, Message: ${protectionData.protection_message}, Owner Email: ${protectionData.owner_email}`);
          
          // Check if the signed-in user is the owner of this protected registration (by email)
          const isOwnerOfData = protectionData.owner_email && userEmail && 
            protectionData.owner_email.toLowerCase() === userEmail.toLowerCase();
          
          if (isOwnerOfData) {
            console.log(`[Profile API v1] ✅ User ${userEmail} is the owner of protected registration ${searchRegdno} - allowing access`);
            // Owner of the data can see their own info - continue with normal flow
          } else {
            // Registration is protected, check if user is site owner
            const userRole = await getUserRole(userEmail);
            console.log(`[DEBUG v1] User email: ${userEmail}, Role: ${userRole}`);
            
            if (userRole !== "owner") {
              // User is not site owner and not the data owner, return protection message
              console.log(`[Profile API v1] 🚫 BLOCKING access to protected registration ${searchRegdno} by ${userEmail} (role: ${userRole})`);
              return NextResponse.json({
                success: false,
                error: "PROTECTED_REGISTRATION",
                message: protectionData.protection_message,
                code: 403
              }, { status: 403 });
            }
            // Site owner can access - continue with normal flow
            console.log(`[Profile API v1] ✅ Owner ${userEmail} accessing protected registration ${searchRegdno}`);
          }
        } else {
          console.log(`[DEBUG v1] No protection data found for ${searchRegdno} (protectionError: ${protectionError})`);
        }
      } catch (err) {
        console.error("[Profile API v1] 🔥 Error checking protection list:", JSON.stringify(err));
        // Continue with normal flow if check fails
      }
    } else {
      console.log(`[DEBUG v1] searchRegdno is empty, skipping protection check for query param`);
    }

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
        // Profile API often fails
      }
    }

    const fallbackRegdno = targetRegdno || session.userId;
    try {
      const credits = await getCredits(fallbackRegdno);
      if (credits?.student?.name) {
        return NextResponse.json({
          success: true,
          profile: {
            registrationNumber: fallbackRegdno,
            name: credits.student.name,
            photoUrl: getStudentPhotoUrl(fallbackRegdno),
            batch: credits.student.batch,
            semester: credits.student.semester,
            department: credits.student.deptCode,
            branch: credits.student.branchCode,
          },
        });
      }
    } catch {
      // credits unavailable
    }

    return NextResponse.json({
      success: true,
      profile: {
        registrationNumber: fallbackRegdno,
        name: "Student",
        photoUrl: getStudentPhotoUrl(fallbackRegdno),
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
