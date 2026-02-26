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

// Use Vercel proxy to bypass ISP-level DNS blocking (e.g., Jio blocking Supabase domains)
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://iablqyjyerpumszenbqa.supabase.co";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const EDGE_FUNCTION = "quick-task";
const USE_PROXY = true; // Enable proxy through Vercel to bypass ISP DNS blocking
const PROXY_URL = "/api/supabase-proxy"; // Vercel API endpoint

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
    console.log(`[GITAM Mobile API] ✅ Using cached data (${Math.round((now - cacheTimestamp) / 1000)}s old)`);
    return cachedData;
  }

  // Build the request URL
  // If proxy is enabled, request goes through Vercel servers
  // Otherwise, it goes directly to Supabase (may fail on some ISPs like Jio)
  let url: string;
  let headers: HeadersInit;

  if (USE_PROXY) {
    // Use Vercel proxy: /api/supabase-proxy?path=/functions/v1/quick-task&endpoint=gettimetable&regdno=...
    url = `${PROXY_URL}?path=/functions/v1/${EDGE_FUNCTION}&endpoint=gettimetable&regdno=${regdno}`;
    headers = {
      "Content-Type": "application/json",
    };
    console.log(`[GITAM Mobile API] 🚀 Fetching via PROXY for ${regdno}`);
    console.log(`[GITAM Mobile API] 📍 URL: ${url}`);
  } else {
    // Direct request to Supabase (may not work on ISPs blocking Supabase)
    url = `${SUPABASE_URL}/functions/v1/${EDGE_FUNCTION}?endpoint=gettimetable&regdno=${regdno}`;
    headers = {
      "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
    };
    console.log(`[GITAM Mobile API] 📡 Fetching DIRECT for ${regdno}`);
    console.log(`[GITAM Mobile API] 📍 URL: ${url}`);
  }

  const startTime = Date.now();
  
  try {
    console.log(`[GITAM Mobile API] ⏳ Starting fetch...`);
    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    console.log(`[GITAM Mobile API] ✅ Response received: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[GITAM Mobile API] ❌ Error ${response.status}: ${errorText}`);
      throw new Error(`API request failed: ${response.status}`);
    }

    const data: EdgeFunctionResponse = await response.json();
    const elapsed = Date.now() - startTime;
    
    console.log(`[GITAM Mobile API] ⏱️  Client fetch took ${elapsed}ms (server: ${data.elapsed})`);
    
    if (!data.success) {
      console.error(`[GITAM Mobile API] ❌ API returned success=false: ${data.error}`);
      throw new Error(data.error || "API request failed");
    }

    console.log(`[GITAM Mobile API] ✔️  DATA LOADED SUCCESSFULLY`);
    console.log(`[GITAM Mobile API] 📊 Got data for: ${data.regdno}`);
    console.log(`[GITAM Mobile API] 📅 Has timetable: ${!!data.timetable}`);
    console.log(`[GITAM Mobile API] 📚 Has attendance: ${!!data.attendance}`);
    console.log(`[GITAM Mobile API] 💰 Has fees: ${!!data.fees}`);
    console.log(`[GITAM Mobile API] 👤 Has profile: ${!!data.profile}`);

    // Cache the response
    cachedData = data;
    cacheTimestamp = now;

    return data;
  } catch (error) {
    const elapsed = Date.now() - startTime;
    console.error(`[GITAM Mobile API] ❌ FETCH FAILED after ${elapsed}ms`);
    console.error(`[GITAM Mobile API] ❌ Error type: ${error instanceof Error ? error.name : typeof error}`);
    console.error(`[GITAM Mobile API] ❌ Error message: ${error instanceof Error ? error.message : String(error)}`);
    console.error(`[GITAM Mobile API] ❌ Full error:`, error);
    throw error;
  }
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
    // Build the request URL
    let url: string;
    let headers: HeadersInit;

    if (USE_PROXY) {
      // Use Vercel proxy
      url = `${PROXY_URL}?path=/functions/v1/quick-endpoint&regno=${encodeURIComponent(regdno)}&semester=${semester}`;
      headers = {
        "Content-Type": "application/json",
      };
      console.log(`[SMS History] 🚀 Fetching via PROXY`);
    } else {
      // Direct request to Supabase
      url = `${SUPABASE_URL}/functions/v1/quick-endpoint?regno=${encodeURIComponent(regdno)}&semester=${semester}`;
      headers = {
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      };
      console.log(`[SMS History] 📡 Fetching DIRECT`);
    }
    
    console.log(`[SMS History] 📍 URL: ${url}`);
    console.log(`[SMS History] ⏳ Starting fetch...`);
    const startTime = Date.now();

    const response = await fetch(url, {
      method: "GET",
      headers,
    });

    const elapsed = Date.now() - startTime;
    console.log(`[SMS History] ✅ Response received in ${elapsed}ms: ${response.status}`);

    if (!response.ok) {
      console.error(`[SMS History] ❌ HTTP ${response.status}`);
      return [];
    }

    const data = await response.json();

    if (data.success && Array.isArray(data.data)) {
      console.log(`[SMS History] ✔️  Got ${data.data.length} messages`);
      // Sort by date (newest first)
      return data.data.sort((a: SMSMessage, b: SMSMessage) => {
        try {
          return new Date(b.date_and_time).getTime() - new Date(a.date_and_time).getTime();
        } catch {
          return 0;
        }
      });
    }

    console.warn(`[SMS History] ⚠️  No data in response or success=false`);
    return [];
  } catch (error) {
    console.error("[SMS History] ❌ Error:", error instanceof Error ? error.message : String(error));
    console.error("[SMS History] ❌ Full error:", error);
    return [];
  }
}


