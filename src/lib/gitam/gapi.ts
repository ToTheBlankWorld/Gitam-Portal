/**
 * GITAM University External API Client
 * Uses the GAPI service at https://gapi.up.railway.app
 * 
 * This is a clean implementation that doesn't require cookie management
 * or web scraping - it uses a centralized API service.
 */

// =============================================================================
// Configuration
// =============================================================================

function getGapiConfig() {
  // No default backend: without explicit env config the client fails closed
  // instead of contacting a third-party host. The v2 API routes (glearn via
  // the InsForge proxy) are the live data path.
  return {
    baseUrl: process.env.GAPI_BASE_URL || "",
    apiKey: process.env.GAPI_KEY || "",
  };
}

// =============================================================================
// Types
// =============================================================================

export interface GAPILoginResult {
  success: boolean;
  session_id?: string;
  error?: string;
  message?: string;
}

export interface GAPIProfileData {
  success: boolean;
  data?: {
    name: string;
    regdno: string;
    campus: string;
    college: string;
    batch: string;
    degree: string;
    course_code: string;
    program: string;
    branch: string;
    class_name: string;
    section: string;
    semester: number;
    email?: string;
    mobile?: string;
    parent_mobile?: string;
    gender?: string;
    apaar_id?: string;
  };
  error?: string;
}

// Actual GAPI response types (based on API testing)
export interface GAPIAttendanceRecord {
  course_code: string;
  course_name: string;
  percentage: string; // "41.67%"
}

export interface GAPIAttendanceData {
  success: boolean;
  attendance?: GAPIAttendanceRecord[];
  overall_percentage?: string; // "67.76"
  filter?: string;
  error?: string;
}

export interface GAPITimetableCourse {
  Category: string;
  "Course Code": string;
  "Course Title": string;
  Credits: string;
  Instructor: string;
  Room: string;
  Schedule: string;
  Type: string;
}

export interface GAPITimetableData {
  success: boolean;
  courses?: GAPITimetableCourse[];
  timetable?: Array<{
    day: string;
    slots: Array<{
      time: string;
      course_code: string;
      course_name?: string;
      faculty?: string;
      room?: string;
    }>;
  }>;
  error?: string;
}

export interface GAPISemesterCourse {
  code: string;
  name: string;
  credits: string;
  final_grade: string;
  category?: string;
  type?: string;
}

export interface GAPISemesterResult {
  cgpa: string;
  courses: GAPISemesterCourse[];
}

export interface GAPIAcademicTrackData {
  success: boolean;
  overall_cgpa?: string; // "6.92"
  semesters?: GAPISemesterResult[];
  error?: string;
}

export interface GAPICourseData {
  success: boolean;
  data?: Array<{
    course_code: string;
    course_name: string;
    credits: number;
    type: string;
    category: string;
    faculty: string;
    room?: string;
    schedule?: string;
  }>;
  error?: string;
}

// =============================================================================
// API Client
// =============================================================================

async function gapiRequest<T>(
  endpoint: string,
  body: Record<string, unknown>
): Promise<T> {
  const config = getGapiConfig();
  
  // Log request details for debugging
  const sessionId = body.session_id as string | undefined;
  console.log(`[GAPI] Request to ${endpoint}, session: ${sessionId?.substring(0, 10) || 'N/A'}...`);
  
  const response = await fetch(`${config.baseUrl}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": config.apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.log(`[GAPI] Error ${response.status}: ${errorText.substring(0, 100)}`);
    // Return error info for session retry handling
    if (response.status === 401) {
      throw new GAPIAuthError("Session expired", errorText);
    }
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

// Custom error for auth failures
export class GAPIAuthError extends Error {
  constructor(message: string, public responseBody: string) {
    super(message);
    this.name = "GAPIAuthError";
  }
}

// Request with automatic session retry - gets fresh session inline
export async function gapiRequestWithRetry<T>(
  endpoint: string,
  sessionId: string,
  refreshSession: () => Promise<string | null>,
  additionalBody: Record<string, unknown> = {},
  maxRetries: number = 3
): Promise<T> {
  let currentSessionId = sessionId;
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await gapiRequest<T>(endpoint, { session_id: currentSessionId, ...additionalBody });
    } catch (error) {
      if (error instanceof GAPIAuthError && attempt < maxRetries - 1) {
        // Session expired - try to refresh and retry
        console.log(`[GAPI] Session expired (attempt ${attempt + 1}/${maxRetries}), refreshing...`);
        const newSessionId = await refreshSession();
        
        if (newSessionId) {
          currentSessionId = newSessionId;
          continue; // Retry immediately with new session
        }
      }
      lastError = error as Error;
      break;
    }
  }
  
  throw lastError || new Error("Request failed after retries");
}

// Atomic login + API call - uses credentials directly to avoid session expiry
export async function gapiAuthenticatedRequest<T>(
  endpoint: string,
  credentials: { username: string; password: string },
  additionalBody: Record<string, unknown> = {},
  maxRetries: number = 3
): Promise<T> {
  const config = getGapiConfig();
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      // Clear any stale session first (on retry)
      if (attempt > 0) {
        console.log(`[GAPI] Clearing stale session for ${credentials.username}...`);
        try {
          await fetch(`${config.baseUrl}/api/logout`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": config.apiKey,
            },
            body: JSON.stringify({ username: credentials.username }),
          });
          // Small delay after logout to let server clean up
          await new Promise(resolve => setTimeout(resolve, 200));
        } catch {
          // Ignore logout errors
        }
      }
      
      // Login first - inline to minimize time between login and request
      console.log(`[GAPI] Authenticating (attempt ${attempt + 1}/${maxRetries})...`);
      
      const loginResponse = await fetch(`${config.baseUrl}/api/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": config.apiKey,
        },
        body: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
        }),
      });
      
      if (!loginResponse.ok) {
        const errorText = await loginResponse.text();
        console.log(`[GAPI] Login request failed: ${loginResponse.status} - ${errorText.substring(0, 100)}`);
        lastError = new Error(`Login request failed: ${loginResponse.status}`);
        if (attempt < maxRetries - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
          continue;
        }
        throw lastError;
      }
      
      const loginResult = await loginResponse.json() as GAPILoginResult;
      
      if (!loginResult.success || !loginResult.session_id) {
        console.log(`[GAPI] Login failed: ${loginResult.error}`);
        lastError = new Error(`Login failed: ${loginResult.error}`);
        if (attempt < maxRetries - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
          continue;
        }
        throw lastError;
      }
      
      // IMMEDIATELY make the API call with the fresh session (no delay)
      const sessionId = loginResult.session_id;
      console.log(`[GAPI] Got session ${sessionId.substring(0, 10)}..., calling ${endpoint}`);
      
      const response = await fetch(`${config.baseUrl}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": config.apiKey,
        },
        body: JSON.stringify({ session_id: sessionId, ...additionalBody }),
      });
      
      if (response.ok) {
        const data = await response.json() as T;
        console.log(`[GAPI] Request to ${endpoint} succeeded`);
        return data;
      }
      
      const errorText = await response.text();
      console.log(`[GAPI] Request failed: ${response.status} - ${errorText.substring(0, 100)}`);
      lastError = new Error(`API request failed: ${response.status} ${response.statusText}`);
      
      // Retry on 401 (session expired between login and request)
      if (response.status === 401 && attempt < maxRetries - 1) {
        console.log(`[GAPI] Session expired immediately, retrying...`);
        continue;
      }
      
      throw lastError;
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxRetries - 1 && !(error instanceof Error && error.message.includes("API request failed"))) {
        console.log(`[GAPI] Attempt ${attempt + 1} failed: ${lastError.message}, retrying...`);
        await new Promise(resolve => setTimeout(resolve, 500));
        continue;
      }
      throw lastError;
    }
  }
  
  throw lastError || new Error("Request failed after retries");
}

// =============================================================================
// Authentication
// =============================================================================

export async function gapiLogin(
  username: string,
  password: string
): Promise<GAPILoginResult> {
  try {
    const result = await gapiRequest<GAPILoginResult>("/api/login", {
      username,
      password,
    });
    return result;
  } catch (error) {
    console.error("[GAPI] Login error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Login failed",
    };
  }
}

export async function gapiLogout(sessionId: string): Promise<{ success: boolean }> {
  try {
    const result = await gapiRequest<{ success: boolean }>("/api/logout", {
      session_id: sessionId,
    });
    return result;
  } catch (error) {
    console.error("[GAPI] Logout error:", error);
    return { success: false };
  }
}



// =============================================================================
// Profile
// =============================================================================

export async function gapiGetProfile(sessionId: string): Promise<GAPIProfileData> {
  try {
    const result = await gapiRequest<GAPIProfileData>("/api/profile", {
      session_id: sessionId,
    });
    return result;
  } catch (error) {
    console.error("[GAPI] Profile error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get profile",
    };
  }
}

// =============================================================================
// Attendance
// =============================================================================

export async function gapiGetAttendance(
  sessionId: string,
  filter: "semester" | "today" | "calendar" = "semester",
  startDate?: string,
  endDate?: string
): Promise<GAPIAttendanceData> {
  try {
    const body: Record<string, unknown> = {
      session_id: sessionId,
      filter,
    };

    if (filter === "calendar" && startDate && endDate) {
      body.start_date = startDate;
      body.end_date = endDate;
    }

    const result = await gapiRequest<GAPIAttendanceData>("/api/attendance", body);
    return result;
  } catch (error) {
    console.error("[GAPI] Attendance error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get attendance",
    };
  }
}

// =============================================================================
// Timetable
// =============================================================================

export async function gapiGetTimetable(sessionId: string): Promise<GAPITimetableData> {
  try {
    const result = await gapiRequest<GAPITimetableData>("/api/timetable", {
      session_id: sessionId,
    });
    return result;
  } catch (error) {
    console.error("[GAPI] Timetable error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get timetable",
    };
  }
}

// =============================================================================
// Academic Track (Results/Grades)
// =============================================================================

export async function gapiGetAcademicTrack(
  sessionId: string,
  semester?: string
): Promise<GAPIAcademicTrackData> {
  try {
    const body: Record<string, unknown> = {
      session_id: sessionId,
    };

    if (semester) {
      body.semester = semester;
    }

    const result = await gapiRequest<GAPIAcademicTrackData>("/api/academic-track", body);
    return result;
  } catch (error) {
    console.error("[GAPI] Academic track error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get academic data",
    };
  }
}

// =============================================================================
// Courses
// =============================================================================

export async function gapiGetCourses(sessionId: string): Promise<GAPICourseData> {
  try {
    // Get timetable which includes courses
    const result = await gapiRequest<GAPITimetableData>("/api/timetable", {
      session_id: sessionId,
    });
    
    if (result.success && result.courses) {
      return {
        success: true,
        data: result.courses.map(c => ({
          course_code: c["Course Code"],
          course_name: c["Course Title"],
          credits: parseInt(c.Credits) || 0,
          type: c.Type,
          category: c.Category,
          faculty: c.Instructor,
        })),
      };
    }

    return {
      success: false,
      error: "No courses found",
    };
  } catch (error) {
    console.error("[GAPI] Courses error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get courses",
    };
  }
}

// =============================================================================
// Utility Functions
// =============================================================================

/** Served through our own route so the upstream photo host stays off the client. */
export function getStudentPhotoUrl(registrationNumber: string): string {
  return `/api/student/photo?regdno=${encodeURIComponent(registrationNumber)}`;
}

/** Served through our own route so the upstream photo host stays off the client. */
export function getStaffPhotoUrl(employeeId: string): string {
  return `/api/faculty-photo?empid=${encodeURIComponent(employeeId)}`;
}
