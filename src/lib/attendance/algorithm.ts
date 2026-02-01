/**
 * Attendance Calculation and Prediction Algorithm
 * Based on analysis of GITAM attendance data
 */

export interface AttendanceData {
  courseCode: string;
  courseName: string;
  totalClasses: number;
  presentCount: number;
  absentCount: number;
  percentage: number;
}

export interface AttendanceRecord {
  date: string;
  time: string;
  courseName: string;
  facultyName: string;
  status: "Present" | "Absent" | "OD" | "Medical";
}

export interface AttendancePrediction {
  currentPercentage: number;
  classesToAttend75: number;
  classesToAttend85: number;
  classesCanSkip75: number;
  classesCanSkip85: number;
  predictedFinal: number;
  riskLevel: "safe" | "warning" | "danger" | "critical";
  message: string;
}

export interface CourseAttendanceSummary {
  courseCode: string;
  courseName: string;
  isLab: boolean;
  totalClasses: number;
  presentCount: number;
  absentCount: number;
  percentage: number;
  prediction: AttendancePrediction;
}

/**
 * Parse attendance CSV data
 */
export function parseAttendanceCSV(csvContent: string): AttendanceRecord[] {
  const lines = csvContent.trim().split("\n");
  const records: AttendanceRecord[] = [];

  // Skip header
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("subject wise") || line.startsWith("Course code") || line.startsWith("Overall")) {
      continue;
    }

    const parts = line.split(",");
    if (parts.length >= 4 && parts[0] && parts[1]) {
      const [dateTime, courseName, facultyName, status] = parts;
      
      if (!dateTime.includes("-")) continue;
      
      const [date, time] = dateTime.split(" ");
      
      if (["Present", "Absent", "OD", "Medical"].includes(status?.trim())) {
        records.push({
          date,
          time: time || "",
          courseName: courseName?.trim() || "",
          facultyName: facultyName?.trim() || "",
          status: status?.trim() as "Present" | "Absent" | "OD" | "Medical",
        });
      }
    }
  }

  return records;
}

/**
 * Calculate attendance summary by course
 */
export function calculateAttendanceByCourse(
  records: AttendanceRecord[]
): Map<string, CourseAttendanceSummary> {
  const courseMap = new Map<string, CourseAttendanceSummary>();

  records.forEach((record) => {
    const courseName = record.courseName;
    if (!courseName) return;

    const existing = courseMap.get(courseName);
    const isPresent = record.status === "Present" || record.status === "OD";
    const isLab = courseName.toLowerCase().includes("lab");

    if (existing) {
      existing.totalClasses += 1;
      existing.presentCount += isPresent ? 1 : 0;
      existing.absentCount += isPresent ? 0 : 1;
      existing.percentage = calculatePercentage(existing.presentCount, existing.totalClasses);
    } else {
      courseMap.set(courseName, {
        courseCode: getCourseCode(courseName),
        courseName,
        isLab,
        totalClasses: 1,
        presentCount: isPresent ? 1 : 0,
        absentCount: isPresent ? 0 : 1,
        percentage: isPresent ? 100 : 0,
        prediction: {
          currentPercentage: 0,
          classesToAttend75: 0,
          classesToAttend85: 0,
          classesCanSkip75: 0,
          classesCanSkip85: 0,
          predictedFinal: 0,
          riskLevel: "safe",
          message: "",
        },
      });
    }
  });

  // Calculate predictions for each course
  courseMap.forEach((course) => {
    course.prediction = predictAttendance(course.presentCount, course.totalClasses);
  });

  return courseMap;
}

/**
 * Calculate overall attendance
 */
export function calculateOverallAttendance(
  records: AttendanceRecord[]
): { percentage: number; present: number; total: number } {
  const total = records.length;
  const present = records.filter(
    (r) => r.status === "Present" || r.status === "OD"
  ).length;
  const percentage = calculatePercentage(present, total);

  return { percentage, present, total };
}

/**
 * Calculate percentage with proper rounding
 */
export function calculatePercentage(present: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((present / total) * 10000) / 100; // Two decimal places
}

/**
 * Predict attendance and calculate required classes
 */
export function predictAttendance(
  currentPresent: number,
  currentTotal: number,
  remainingClasses: number = 20 // Default assumption
): AttendancePrediction {
  const currentPercentage = calculatePercentage(currentPresent, currentTotal);

  // Calculate classes needed to reach 75%
  // Formula: (P + x) / (T + x) >= 0.75
  // Solving: x >= (0.75T - P) / 0.25
  const classesToAttend75 = Math.max(
    0,
    Math.ceil((0.75 * currentTotal - currentPresent) / 0.25)
  );

  // Calculate classes needed to reach 85%
  const classesToAttend85 = Math.max(
    0,
    Math.ceil((0.85 * currentTotal - currentPresent) / 0.15)
  );

  // Calculate classes that can be skipped while maintaining 75%
  // Formula: P / (T + x) >= 0.75
  // Solving: x <= P/0.75 - T
  const classesCanSkip75 = Math.max(
    0,
    Math.floor(currentPresent / 0.75 - currentTotal)
  );

  // Calculate classes that can be skipped while maintaining 85%
  const classesCanSkip85 = Math.max(
    0,
    Math.floor(currentPresent / 0.85 - currentTotal)
  );

  // Predict final percentage assuming 80% future attendance
  const futurePresent = currentPresent + Math.round(remainingClasses * 0.8);
  const futureTotal = currentTotal + remainingClasses;
  const predictedFinal = calculatePercentage(futurePresent, futureTotal);

  // Determine risk level
  let riskLevel: "safe" | "warning" | "danger" | "critical";
  let message: string;

  if (currentPercentage >= 85) {
    riskLevel = "safe";
    message = `You're doing great! Can skip ${classesCanSkip85} more classes.`;
  } else if (currentPercentage >= 75) {
    riskLevel = "warning";
    message = `Above minimum. Attend ${classesToAttend85} more to reach 85%.`;
  } else if (currentPercentage >= 60) {
    riskLevel = "danger";
    message = `Below 75%! Need to attend ${classesToAttend75} consecutive classes.`;
  } else {
    riskLevel = "critical";
    message = `Critical! Attendance very low. Prioritize attending all classes.`;
  }

  return {
    currentPercentage,
    classesToAttend75,
    classesToAttend85,
    classesCanSkip75,
    classesCanSkip85,
    predictedFinal,
    riskLevel,
    message,
  };
}

/**
 * Get course code from course name (basic mapping)
 */
function getCourseCode(courseName: string): string {
  const codeMap: Record<string, string> = {
    "Preparation for Campus Placement-2": "CLAD2031",
    "Artificial Intelligence": "CSEN2031",
    "Artificial Intelligence Lab": "CSEN2031P",
    "Cryptography and Network Security": "CSEN2071",
    "OOSE Based Application Development": "CSEN2092",
    "OOSE Based Application Development Lab": "CSEN2092P",
    "Digital Forensics": "CSEN3091",
    "Digital Forensics Lab": "CSEN3091P",
    "Information Security": "CSEN4101",
    "Production and Operations Management": "OPTS2001",
  };

  return codeMap[courseName] || "UNKNOWN";
}

/**
 * Calculate what-if scenarios
 */
export function calculateWhatIf(
  currentPresent: number,
  currentTotal: number,
  scenario: {
    attendNext: number;
    skipNext: number;
  }
): number {
  const newPresent = currentPresent + scenario.attendNext;
  const newTotal = currentTotal + scenario.attendNext + scenario.skipNext;
  return calculatePercentage(newPresent, newTotal);
}

/**
 * Get attendance streak (consecutive presents/absents)
 */
export function getAttendanceStreak(
  records: AttendanceRecord[],
  courseName?: string
): { type: "present" | "absent"; count: number } {
  let filtered = records;
  if (courseName) {
    filtered = records.filter((r) => r.courseName === courseName);
  }

  // Sort by date descending
  const sorted = [...filtered].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  if (sorted.length === 0) {
    return { type: "present", count: 0 };
  }

  const firstStatus = sorted[0].status === "Present" || sorted[0].status === "OD"
    ? "present"
    : "absent";
  let count = 0;

  for (const record of sorted) {
    const isPresent = record.status === "Present" || record.status === "OD";
    if ((firstStatus === "present" && isPresent) || (firstStatus === "absent" && !isPresent)) {
      count++;
    } else {
      break;
    }
  }

  return { type: firstStatus, count };
}

/**
 * Get attendance by day of week
 */
export function getAttendanceByDay(
  records: AttendanceRecord[]
): Map<string, { present: number; absent: number; percentage: number }> {
  const dayMap = new Map<string, { present: number; absent: number; percentage: number }>();
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  records.forEach((record) => {
    const date = new Date(record.date);
    const dayName = days[date.getDay()];
    const isPresent = record.status === "Present" || record.status === "OD";

    const existing = dayMap.get(dayName) || { present: 0, absent: 0, percentage: 0 };
    existing.present += isPresent ? 1 : 0;
    existing.absent += isPresent ? 0 : 1;
    existing.percentage = calculatePercentage(
      existing.present,
      existing.present + existing.absent
    );
    dayMap.set(dayName, existing);
  });

  return dayMap;
}

/**
 * Get monthly attendance trend
 */
export function getMonthlyTrend(
  records: AttendanceRecord[]
): Map<string, { present: number; total: number; percentage: number }> {
  const monthMap = new Map<string, { present: number; total: number; percentage: number }>();

  records.forEach((record) => {
    const date = new Date(record.date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const isPresent = record.status === "Present" || record.status === "OD";

    const existing = monthMap.get(monthKey) || { present: 0, total: 0, percentage: 0 };
    existing.total += 1;
    existing.present += isPresent ? 1 : 0;
    existing.percentage = calculatePercentage(existing.present, existing.total);
    monthMap.set(monthKey, existing);
  });

  return monthMap;
}
