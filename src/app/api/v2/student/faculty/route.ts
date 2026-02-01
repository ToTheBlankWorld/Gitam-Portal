import { NextResponse } from "next/server";
import { getTimetable, TimetableSlot } from "@/lib/gitam/mobile-api";
import { getSession } from "@/lib/session";

interface FacultyData {
  name: string;
  employeeId: string;
  courses: Array<{
    code: string;
    name: string;
  }>;
}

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

    console.log(`[API] Fetching faculty for ${regdno} via Mobile API timetable`);
    const timetable = await getTimetable(regdno);

    // Extract unique faculty from all days
    const facultyMap = new Map<string, FacultyData>();
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

    for (const day of days) {
      const slots: TimetableSlot[] = (timetable as unknown as Record<string, TimetableSlot[]>)[day] || [];
      
      for (const slot of slots) {
        const empName = slot.emp_name?.trim();
        const empId = slot.empid?.trim();
        const courseCode = slot.subjecT_CODE?.trim();
        const courseName = slot.subject_name?.trim();

        if (empName && empId) {
          const existing = facultyMap.get(empId);
          
          if (existing) {
            // Add course if not already added
            const hasCourse = existing.courses.some(c => c.code === courseCode);
            if (!hasCourse && courseCode && courseName) {
              existing.courses.push({ code: courseCode, name: courseName });
            }
          } else {
            facultyMap.set(empId, {
              name: empName,
              employeeId: empId,
              courses: courseCode && courseName ? [{ code: courseCode, name: courseName }] : [],
            });
          }
        }
      }
    }

    // Convert map to array and add photo URLs (using proxy to avoid CORS)
    const faculty = Array.from(facultyMap.values()).map(f => ({
      name: f.name,
      employeeId: f.employeeId,
      designation: "Faculty",
      department: "",
      courses: f.courses.map(c => c.name),
      courseDetails: f.courses,
      photoUrl: `/api/faculty-photo?empid=${f.employeeId}`,
    }));

    // Sort by name
    faculty.sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({
      success: true,
      faculty,
      studentInfo: {
        name: timetable.name,
        regdno: timetable.regdno,
        campus: timetable.campus,
        branch: timetable.branch,
        semester: timetable.semester,
      },
    });
  } catch (error) {
    console.error("[API] Error fetching faculty:", error);
    return NextResponse.json(
      { error: "Failed to fetch faculty data" },
      { status: 500 }
    );
  }
}
