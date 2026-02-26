/**
 * GITAM Student Mobile API Client
 * Uses Supabase Edge Function as proxy to the GITAM API
 * 
 * The edge function returns ALL data (timetable, attendance, fees, profile)
 * in a single ~400ms call - much faster than GAPI's 5-10s per endpoint!
 */

// =============================================================================
// Configuration
// =============================================================================

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://iablqyjyerpumszenbqa.supabase.co";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const EDGE_FUNCTION = "quick-task";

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

  // The edge function returns ALL data regardless of endpoint - just use gettimetable
  const url = `${SUPABASE_URL}/functions/v1/${EDGE_FUNCTION}?endpoint=gettimetable&regdno=${regdno}`;
  
  console.log(`[GITAM Mobile API] Fetching all data for ${regdno}`);
  const startTime = Date.now();
  
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[GITAM Mobile API] Error ${response.status}: ${errorText}`);
    throw new Error(`API request failed: ${response.status}`);
  }

  const data: EdgeFunctionResponse = await response.json();
  console.log(`[GITAM Mobile API] All data fetched in ${Date.now() - startTime}ms (server: ${data.elapsed})`);
  
  if (!data.success) {
    throw new Error(data.error || "API request failed");
  }

  // Cache the response
  cachedData = data;
  cacheTimestamp = now;

  return data;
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
    const url = `https://iablqyjyerpumszenbqa.supabase.co/functions/v1/quick-endpoint?regno=${encodeURIComponent(regdno)}&semester=${semester}`;
    
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      console.error(`[SMS History] HTTP ${response.status}`);
      return [];
    }

    const data = await response.json();

    if (data.success && Array.isArray(data.data)) {
      // Sort by date (newest first)
      return data.data.sort((a: SMSMessage, b: SMSMessage) => {
        try {
          return new Date(b.date_and_time).getTime() - new Date(a.date_and_time).getTime();
        } catch {
          return 0;
        }
      });
    }

    return [];
  } catch (error) {
    console.error("[SMS History] Error:", error);
    return [];
  }
}


