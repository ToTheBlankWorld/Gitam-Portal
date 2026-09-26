import { NextResponse } from "next/server";
import { getProfile, getCredits } from "@/lib/gitam/glearn";
import { getSession } from "@/lib/session";
import { logSearchHistoryServer } from "@/lib/search-history-server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { getUserRole } from "@/lib/roles";

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const regdno = session.studentId || session.userId;
    const userEmail = (session.email || session.userEmail || "").toLowerCase();
    
    if (!regdno) {
      return NextResponse.json({ error: "No student ID found" }, { status: 400 });
    }

    // Check if registration is protected
    if (regdno) {
      try {
        console.log(`[DEBUG v2] Starting protection check for regdno: ${regdno}`);
        const insforge = createInsForgeServiceClient();
        console.log(`[DEBUG v2] InsForge client created`);
        
        const { data: protectionData, error: protectionError } = await insforge.database
          .from("protection_list")
          .select("id, protection_message, owner_email")
          .eq("registration_number", regdno)
          .single();

        console.log(`[DEBUG v2] Protection query result - data: ${JSON.stringify(protectionData)}, error: ${JSON.stringify(protectionError)}`);

        if (protectionData) {
          console.log(`[DEBUG v2] Protection data found! ID: ${protectionData.id}, Message: ${protectionData.protection_message}, Owner Email: ${protectionData.owner_email}`);
          
          // Check if the signed-in user is the owner of this protected registration (by email)
          const isOwnerOfData = protectionData.owner_email && userEmail && 
            protectionData.owner_email.toLowerCase() === userEmail.toLowerCase();
          
          if (isOwnerOfData) {
            console.log(`[Profile API v2] ✅ User ${userEmail} is the owner of protected registration ${regdno} - allowing access`);
            // Owner of the data can see their own info - continue with normal flow
          } else {
            // Registration is protected, check if user is site owner
            const userRole = await getUserRole(userEmail);
            console.log(`[DEBUG v2] User email: ${userEmail}, Role: ${userRole}`);
            
            if (userRole !== "owner") {
              // User is not site owner and not the data owner, return protection message
              console.log(`[Profile API v2] 🚫 BLOCKING access to protected registration ${regdno} by ${userEmail} (role: ${userRole})`);
              return NextResponse.json({
                success: false,
                error: "PROTECTED_REGISTRATION",
                message: protectionData.protection_message,
                code: 403
              }, { status: 403 });
            }
            // Site owner can access - continue with normal flow
            console.log(`[Profile API v2] ✅ Owner ${userEmail} accessing protected registration ${regdno}`);
          }
        } else {
          console.log(`[DEBUG v2] No protection data found for ${regdno} (protectionError: ${protectionError})`);
        }
      } catch (err) {
        console.error("[Profile API v2] 🔥 Error checking protection list:", JSON.stringify(err));
        // Continue with normal flow if check fails
      }
    } else {
      console.log(`[DEBUG v2] regdno is empty, skipping protection check`);
    }

    console.log(`[API] Fetching profile for ${regdno} via glearn`);

    // getstudentdetails has no batch field; GetCreditsDataSP carries it.
    const [profile, credits] = await Promise.all([
      getProfile(regdno),
      getCredits(regdno).catch(() => null),
    ]);

    let profileName = profile?.name || credits?.student?.name || "Student";

    // Log the search and check rate limit BEFORE returning profile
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
          batch: credits?.student?.batch || "",
          semester: credits?.student?.semester ?? "",
          department: credits?.student?.deptCode || "",
          branch: credits?.student?.branchCode || "",
        },
      });
    }

    return NextResponse.json({
      success: true,
      profile: {
        registrationNumber: profile.regdno,
        name: profile.name,
        email: profile.email,
        mobile: profile.mobile,
        parentMobile: profile.parentMobile,
        parentEmail: profile.parentEmail,
        fatherName: profile.fatherName,
        motherName: profile.motherName,
        dob: profile.dob,
        gender: profile.gender === "M" ? "Male" : profile.gender === "F" ? "Female" : profile.gender,
        bloodGroup: profile.bloodGroup,
        aadhar: profile.aadhar,
        campus: profile.campus,
        college: profile.college,
        collegeCode: profile.collegeCode,
        degree: profile.program,
        program: profile.program,
        programs: profile.programs,
        course: profile.courseCode,
        branch: profile.branch,
        status: profile.status,
        batch: credits?.student?.batch || "",
        department: credits?.student?.deptCode || "",
        semester: profile.semester,
        section: profile.section,
        address: profile.address,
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
