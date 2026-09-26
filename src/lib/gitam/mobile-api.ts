/**
 * GITAM Student Mobile API Client
 *
 * Timetable / attendance / fees / profile batch feed. The legacy
 * `gitam-batch` edge function no longer exists on the backend (only
 * `gitam-proxy` is deployed), and its upstream needs an auth token we do
 * not have - so the batch feed is unavailable. Callers already degrade
 * gracefully (dashboard `scheduleUnavailable`, attendance/timetable
 * `unavailable:true`), so fail fast here instead of hitting a deleted
 * function. Profile/fees live on glearn.ts via `gitam-proxy`; SMS history
 * below also goes through `gitam-proxy`.
 */

// =============================================================================
// Configuration
// =============================================================================

const INSFORGE_URL = process.env.NEXT_PUBLIC_INSFORGE_URL || "https://api.insforge.dev";
const INSFORGE_ANON_KEY = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY || "";
// Own backend's proxy function (NOT an upstream URL - safe to reference).
const PROXY_FUNCTION = "gitam-proxy";

// =============================================================================
// Types
// =============================================================================

export interface StudentInfo {
  name: string;
  regdno: string;
  campus: string;
  college: string;
  branch: string;
  semester: string;
  batch: string;
  section: string | null;
  gender: string;
  curr_sem?: string;
}

export interface TimetableSlot {
  weekday: string;
  subjecT_CODE: string;
  subject_name: string;
  roomno: string;
  emp_name: string;
  building_name: string;
  empid: string;
  timeslots: string;
}

export interface TimetableResponse extends StudentInfo {
  monday: TimetableSlot[];
  tuesday: TimetableSlot[];
  wednesday: TimetableSlot[];
  thursday: TimetableSlot[];
  friday: TimetableSlot[];
  saturday: TimetableSlot[];
}

export interface AttendanceToday {
  date: string;
  course: string;
  faculty: string;
  status: string;
}

export interface AttendanceSemester {
  coursecode: string;
  coursename: string;
  percentage: string;
}

export interface AttendanceRecord {
  coursecode: string;
  coursename: string;
  percentage: string;
}

export interface AttendanceResponse extends StudentInfo {
  overall_percentile: string;
  today: AttendanceToday[];
  yesterday: AttendanceToday[];
  sem: AttendanceSemester[];
}

export interface FeeTransaction {
  transaction_ID: string;
  payment_date: string;
  total_fare: string;
  fee_type: string;
  description?: string;
}

export interface FeesResponse extends StudentInfo {
  hostel: FeeTransaction[];
  tuition: FeeTransaction[];
  evaluation: FeeTransaction[];
  others: FeeTransaction[];
}

export interface ProfileResponse {
  regdno: string;
  name: string;
  mobile: string;
  curr_sem: string;
  collegE_CODE: string;
  campus: string;
  degree_code: string;
  batch: string;
  gender: string;
  branch_code: string;
  class_details: string;
  section: string;
  aadhaR_NO: string;
  nationality: string;
  emailid: string;
  religion: string;
  city: string;
  pincode: string;
  state: string;
  parent_mobile: string;
  father_name: string;
  dept_code: string;
  course_code: string;
}

// Edge function response - returns ALL data in one call
// Attendance and Fees are objects with nested arrays, not flat arrays
export interface EdgeFunctionResponse {
  success: boolean;
  regdno: string;
  fetchedAt: string;
  elapsed: string;
  timetable: TimetableResponse;
  attendance: AttendanceResponse;  // Object with today/yesterday/sem arrays
  fees: FeesResponse;              // Object with tuition/hostel/evaluation/others arrays
  profile: ProfileResponse[];      // Array with single profile object
  error?: string;
}

// =============================================================================
// API Client - Single call gets everything!
// =============================================================================

let cachedData: EdgeFunctionResponse | null = null;
let cacheTimestamp: number = 0;
const CACHE_TTL = 60000; // 1 minute cache

export async function fetchAllStudentData(regdno: string): Promise<EdgeFunctionResponse> {
  // Check cache first (valid for 1 minute)
  const now = Date.now();
  if (cachedData && cachedData.regdno === regdno && now - cacheTimestamp < CACHE_TTL) {
    console.log(`[GITAM Mobile API] Using cached data (${Math.round((now - cacheTimestamp) / 1000)}s old)`);
    return cachedData;
  }

  // No batch feed exists on the backend (gitam-batch was removed; only
  // gitam-proxy is deployed and it fronts glearn, not the mobile API).
  // Fail fast so callers fall back to their unavailable UI immediately
  // instead of waiting on a 404 round-trip.
  void regdno;
  throw new Error("Batch feed unavailable (gitam-batch not deployed)");
}

// =============================================================================
// Convenience Functions - Extract specific data from cached response
// =============================================================================

export async function getTimetable(regdno: string): Promise<TimetableResponse> {
  const data = await fetchAllStudentData(regdno);
  return data.timetable;
}

export async function getAttendance(regdno: string): Promise<AttendanceResponse> {
  const data = await fetchAllStudentData(regdno);
  return data.attendance;
}

export async function getFees(regdno: string): Promise<FeesResponse> {
  const data = await fetchAllStudentData(regdno);
  return data.fees;
}

export async function getProfile(regdno: string): Promise<ProfileResponse | null> {
  const data = await fetchAllStudentData(regdno);
  return data.profile?.[0] || null;
}

export function clearCache(): void {
  cachedData = null;
  cacheTimestamp = 0;
  console.log("[GITAM Mobile API] Cache cleared");
}

// =============================================================================
// Dashboard Data - Wrapper for compatibility with existing code
// =============================================================================

export interface DashboardData {
  timetable: TimetableResponse | null;
  attendance: AttendanceResponse | null;
  fees: FeesResponse | null;
  profile: ProfileResponse | null;
  fetchedAt: string;
  elapsed: string;
}

export async function getAllStudentData(regdno: string): Promise<DashboardData> {
  const data = await fetchAllStudentData(regdno);
  
  return {
    timetable: data.timetable || null,
    attendance: data.attendance || null,
    fees: data.fees || null,
    profile: data.profile?.[0] || null,
    fetchedAt: data.fetchedAt,
    elapsed: data.elapsed,
  };
}

// =============================================================================
// Utility Functions
// =============================================================================

export function getTodayClasses(timetable: TimetableResponse): TimetableSlot[] {
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
  const today = days[new Date().getDay()];
  
  switch (today) {
    case "monday": return timetable.monday || [];
    case "tuesday": return timetable.tuesday || [];
    case "wednesday": return timetable.wednesday || [];
    case "thursday": return timetable.thursday || [];
    case "friday": return timetable.friday || [];
    case "saturday": return timetable.saturday || [];
    default: return [];
  }
}

export function getOverallAttendance(attendance: AttendanceResponse | null): number {
  if (!attendance) return 0;
  return parseFloat(attendance.overall_percentile) || 0;
}

export function getTotalFeesPaid(fees: FeesResponse | null): number {
  if (!fees) return 0;
  const tuition = fees.tuition?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
  const hostel = fees.hostel?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
  const evaluation = fees.evaluation?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
  const others = fees.others?.reduce((sum, t) => sum + (parseInt(t.total_fare) || 0), 0) || 0;
  return tuition + hostel + evaluation + others;
}

// =============================================================================
// SMS History - Fetch from sms-history edge function
// =============================================================================

export interface SMSMessage {
  date_and_time: string;
  sms_description: string;
}

export async function getSMSHistory(regdno: string, semester: number): Promise<SMSMessage[]> {
  try {
    // Served by gitam-proxy's `sms` action (raw upstream array passthrough).
    const url = `${INSFORGE_URL}/functions/${PROXY_FUNCTION}?action=sms&regdno=${encodeURIComponent(regdno)}&semester=${semester}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${INSFORGE_ANON_KEY}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        console.error(`[SMS History] HTTP ${response.status}`);
        return [];
      }

      const data = await response.json();
      // Proxy streams the raw upstream array; accept that or the legacy
      // { success, data } envelope.
      const rows: unknown = Array.isArray(data) ? data : data?.data;

      if (Array.isArray(rows)) {
        const messages: SMSMessage[] = (rows as Record<string, unknown>[])
          .filter((item) => item?.date_and_time && (item?.sms_description ?? (item as Record<string, unknown>).smS_description))
          .map((item) => ({
            date_and_time: String(item.date_and_time),
            sms_description: String(item.sms_description ?? (item as Record<string, unknown>).smS_description ?? ""),
          }))
          // Sort by date (newest first)
          .sort((a, b) => {
            try {
              return new Date(b.date_and_time).getTime() - new Date(a.date_and_time).getTime();
            } catch {
              return 0;
            }
          });
        return messages;
      }
    } finally {
      clearTimeout(timer);
    }

    return [];
  } catch (error) {
    console.error("[SMS History] Error:", error);
    return [];
  }
}


