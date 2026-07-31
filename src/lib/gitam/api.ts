/**
 * GITAM University API Integration
 * Handles authentication and data fetching from GITAM's student portal
 * 
 * Documentation: See GITAM_API_ENDPOINTS.md for full endpoint list
 * 
 * Base URLs:
 * - Login: https://login.gitam.edu/Login.aspx
 * - Student Portal: https://gstudent.gitam.edu
 * - Photo: https://doeresults.gitam.edu/photo/img.aspx
 * - Staff Photo: https://gstaff.gitam.edu/img1.aspx
 */

import axios from "axios";
import * as cheerio from "cheerio";

// Base URLs
const GITAM_LOGIN_URL = "https://login.gitam.edu/Login.aspx";
const GSTUDENT_BASE = "https://gstudent.gitam.edu";
const GITAM_PHOTO_URL = "https://doeresults.gitam.edu/photo/img.aspx";
const GITAM_STAFF_PHOTO_URL = "https://gstaff.gitam.edu/img1.aspx";

// =============================================================================
// Types
// =============================================================================

export interface GitamLoginResult {
  success: boolean;
  error?: string;
  cookies?: string[];
  student?: {
    name: string;
    registrationNumber: string;
    branch?: string;
    semester?: number;
    campus?: string;
    college?: string;
    photoUrl: string;
  };
}

export interface AttendanceRecord {
  courseCode: string;
  courseName: string;
  totalClasses: number;
  present: number;
  absent: number;
  percentage: number;
}

export interface AttendanceData {
  overall: number;
  records: AttendanceRecord[];
}

export interface TimetableSlot {
  time: string;
  courseCode: string;
  courseName?: string;
  faculty?: string;
  room?: string;
}

export interface TimetableDay {
  day: string;
  slots: TimetableSlot[];
}

export interface CourseInfo {
  courseCode: string;
  courseName: string;
  room: string;
  credits: number;
  type: string;
  category: string;
  instructor: string;
  schedule: string;
}

export interface CourseStructure {
  courseCode: string;
  courseName: string;
  courseType: string;
  category: string;
  audit: string;
  credits: number;
}

export interface SemesterResult {
  branch: string;
  semester: number;
  process: string;
  examDate: string;
}

export interface FeePayment {
  transactionId: string;
  paymentDate: string;
  amount: number;
  description?: string;
  status?: string;
}

export interface FeeData {
  tuitionFees: FeePayment[];
  otherFees: FeePayment[];
  examFees: FeePayment[];
  placementFees: FeePayment[];
}

export interface Notice {
  title: string;
  date: string;
  content: string;
  link?: string;
}

export interface FacultyInfo {
  name: string;
  employeeId: string;
  designation?: string;
  department?: string;
  email?: string;
  phone?: string;
  photoUrl: string;
}

export interface StudentProfile {
  registrationNumber: string;
  name: string;
  campus: string;
  college: string;
  batch: string;
  degree: string;
  courseCode: string;
  program: string;
  branch: string;
  className: string;
  section: string;
  semester: number;
  apaarId?: string;
  gender?: string;
  parentMobile?: string;
}

// =============================================================================
// Cookie Manager
// =============================================================================

class CookieManager {
  private cookies: string[] = [];

  updateFromHeaders(headers: Record<string, unknown>) {
    const newCookies = (headers["set-cookie"] as string[]) || [];
    newCookies.forEach((cookie: string) => {
      const cookieName = cookie.split("=")[0];
      this.cookies = this.cookies.filter(c => !c.startsWith(cookieName + "="));
      this.cookies.push(cookie.split(";")[0]);
    });
  }

  getCookieString(): string {
    return this.cookies.join("; ");
  }

  getCookies(): string[] {
    return [...this.cookies];
  }

  setCookies(cookies: string[]) {
    this.cookies = [...cookies];
  }
}

// =============================================================================
// HTTP Client Factory
// =============================================================================

function createGitamClient(cookies: string[]) {
  return axios.create({
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Cookie": cookies.join("; "),
      "X-Requested-With": "XMLHttpRequest",
    },
  });
}

// =============================================================================
// Authentication
// =============================================================================

export async function authenticateWithGitam(
  userId: string,
  password: string
): Promise<GitamLoginResult> {
  const cookieManager = new CookieManager();
  
  try {
    console.log("[GITAM Auth] Fetching login page...");
    const loginPageResponse = await axios.get(GITAM_LOGIN_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    cookieManager.updateFromHeaders(loginPageResponse.headers);
    const $ = cheerio.load(loginPageResponse.data);

    const viewState = $('input[name="__VIEWSTATE"]').val() as string;
    const viewStateGenerator = $('input[name="__VIEWSTATEGENERATOR"]').val() as string;
    const viewStateEncrypted = $('input[name="__VIEWSTATEENCRYPTED"]').val() as string;
    const eventValidation = $('input[name="__EVENTVALIDATION"]').val() as string;

    if (!viewState || !eventValidation) {
      console.error("[GITAM Auth] Missing form tokens");
      return {
        success: false,
        error: "Unable to access login page. Please try again.",
      };
    }

    console.log("[GITAM Auth] Submitting login form...");
    const formData = new URLSearchParams();
    formData.append("__EVENTTARGET", "");
    formData.append("__EVENTARGUMENT", "");
    formData.append("__VIEWSTATE", viewState);
    formData.append("__VIEWSTATEGENERATOR", viewStateGenerator);
    formData.append("__VIEWSTATEENCRYPTED", viewStateEncrypted || "");
    formData.append("__EVENTVALIDATION", eventValidation);
    formData.append("txtusername", userId);
    formData.append("password", password);
    formData.append("Submit", "Submit");

    const loginResponse = await axios.post(GITAM_LOGIN_URL, formData.toString(), {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Cookie": cookieManager.getCookieString(),
        "Referer": GITAM_LOGIN_URL,
        "Origin": "https://login.gitam.edu",
      },
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
    });

    cookieManager.updateFromHeaders(loginResponse.headers);

    const redirectUrl = loginResponse.headers.location;
    const isSuccess = loginResponse.status === 302 && 
                      redirectUrl && 
                      redirectUrl.includes("gstudent.gitam.edu");

    if (!isSuccess) {
      console.error("[GITAM Auth] Login failed - redirect:", redirectUrl);
      
      if (loginResponse.data) {
        const $error = cheerio.load(loginResponse.data);
        const errorMessage = $error("#lblmessage, .error, .alert").text().trim();
        if (errorMessage) {
          return { success: false, error: errorMessage };
        }
      }
      
      if (redirectUrl?.includes("Error")) {
        return {
          success: false,
          error: "Invalid credentials. Please check your Registration Number and Password.",
        };
      }
      
      return { success: false, error: "Login failed. Please check your credentials." };
    }

    console.log("[GITAM Auth] Following redirect to student portal...");
    const dashboardResponse = await axios.get(redirectUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Cookie": cookieManager.getCookieString(),
        "Referer": GITAM_LOGIN_URL,
      },
      maxRedirects: 5,
    });

    cookieManager.updateFromHeaders(dashboardResponse.headers);

    const $dashboard = cheerio.load(dashboardResponse.data);
    const pageText = $dashboard("body").text();

    const nameMatch = pageText.match(/([A-Z\s]+)\s*\((\d{10})\)/);
    let studentName = "Student";
    if (nameMatch) {
      studentName = nameMatch[1].trim();
    }

    console.log("[GITAM Auth] Login successful for:", studentName);

    return {
      success: true,
      cookies: cookieManager.getCookies(),
      student: {
        name: studentName,
        registrationNumber: userId,
        photoUrl: `${GITAM_PHOTO_URL}?id=${userId}`,
      },
    };
  } catch (error) {
    console.error("[GITAM Auth] Error:", error);
    
    if (axios.isAxiosError(error)) {
      if (error.code === "ECONNREFUSED" || error.code === "ETIMEDOUT") {
        return {
          success: false,
          error: "Unable to connect to GITAM portal. Please check your internet connection.",
        };
      }
    }
    
    return {
      success: false,
      error: "An unexpected error occurred. Please try again.",
    };
  }
}

// =============================================================================
// Student Profile
// =============================================================================

export async function fetchStudentProfile(cookies: string[]): Promise<StudentProfile | null> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetStudentData`);
    const $ = cheerio.load(response.data);
    
    const profile: Partial<StudentProfile> = {};
    
    $("table tr, .form-group, .profile-row").each((i, row) => {
      const text = $(row).text().toLowerCase();
      const value = $(row).find("span, input, td:last-child").text().trim() || 
                   $(row).find("input").val() as string;
      
      if (text.includes("registration") && value) profile.registrationNumber = value;
      if (text.includes("campus") && value) profile.campus = value;
      if (text.includes("college") && value) profile.college = value;
      if (text.includes("batch") && value) profile.batch = value;
      if (text.includes("degree") && value) profile.degree = value;
      if (text.includes("program") && value) profile.program = value;
      if (text.includes("branch") && value) profile.branch = value;
      if (text.includes("section") && value) profile.section = value;
      if (text.includes("semester") && value) profile.semester = parseInt(value) || 0;
    });

    profile.gender = ($('#GENDER').val() as string) || undefined;
    profile.parentMobile = ($('#parent_mobile').val() as string) || undefined;

    return profile as StudentProfile;
  } catch (error) {
    console.error("[GITAM] Error fetching profile:", error);
    return null;
  }
}

// =============================================================================
// Attendance
// =============================================================================

export async function fetchAttendance(cookies: string[]): Promise<AttendanceData> {
  try {
    const client = createGitamClient(cookies);
    console.log("[GITAM] Fetching attendance with cookies:", cookies.length, "cookies");
    
    // First, get the main attendance page to extract overall percentage
    const mainResponse = await client.get(`${GSTUDENT_BASE}/Home/GetAttendance/`);
    const $main = cheerio.load(mainResponse.data);
    const overallPercentage = parseFloat($main('input#userId').val() as string) || 0;
    console.log("[GITAM] Overall percentage:", overallPercentage);
    
    // Now fetch the actual attendance data from AJAX endpoint
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetAttendancedatachart`, {
      params: { category: 'subject' }
    });
    console.log("[GITAM] Attendance data response size:", response.data?.length || 0, "chars");
    
    const $ = cheerio.load(response.data);
    const records: AttendanceRecord[] = [];
    
    // Parse the table - format: Course code | Course name | Percentage (with progress bar)
    // Table has 3 columns only
    $("table tbody tr, table tr").each((i, row) => {
      const cells = $(row).find("td");
      if (cells.length >= 3) {
        const courseCode = $(cells[0]).text().trim();
        const courseName = $(cells[1]).text().trim();
        
        // Percentage cell contains span with XX% and a progress bar
        const percentageText = $(cells[2]).find("span").text().trim() || $(cells[2]).text().trim();
        const percentage = parseFloat(percentageText.replace('%', '')) || 0;
        
        // Extract value from progress bar for accurate percentage
        const progressValue = $(cells[2]).find("progress").attr("value");
        const accuratePercentage = progressValue ? parseFloat(progressValue) : percentage;
        
        if (courseCode && courseCode.match(/^[A-Z]{4}\d{4}/)) {
          records.push({
            courseCode,
            courseName,
            totalClasses: 0, // Not available from this endpoint
            present: 0,      // Not available from this endpoint  
            absent: 0,       // Not available from this endpoint
            percentage: Math.round(accuratePercentage * 100) / 100,
          });
        }
      }
    });

    console.log("[GITAM] Parsed", records.length, "attendance records");
    return { overall: overallPercentage, records };
  } catch (error) {
    console.error("[GITAM] Error fetching attendance:", error);
    return { overall: 0, records: [] };
  }
}

// =============================================================================
// Timetable
// =============================================================================

export async function fetchTimetable(cookies: string[]): Promise<{
  weeklySchedule: TimetableDay[];
  courseDetails: CourseInfo[];
}> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/Gettimetable/`);
    const $ = cheerio.load(response.data);
    
    const weeklySchedule: TimetableDay[] = [];
    const courseDetails: CourseInfo[] = [];
    
    const tables = $("table");
    
    if (tables.length >= 1) {
      const scheduleTable = $(tables[0]);
      const timeSlots: string[] = [];
      
      scheduleTable.find("thead tr th, tr:first-child th").each((i, th) => {
        if (i > 0) {
          timeSlots.push($(th).text().trim());
        }
      });

      scheduleTable.find("tbody tr, tr:not(:first-child)").each((i, row) => {
        const cells = $(row).find("td");
        if (cells.length > 0) {
          const day = $(cells[0]).text().trim();
          const slots: TimetableSlot[] = [];
          
          cells.each((j, cell) => {
            if (j > 0 && timeSlots[j - 1]) {
              const cellText = $(cell).text().trim();
              if (cellText) {
                slots.push({
                  time: timeSlots[j - 1],
                  courseCode: cellText,
                });
              }
            }
          });

          if (day && day.match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/i)) {
            weeklySchedule.push({ day, slots });
          }
        }
      });
    }

    if (tables.length >= 2) {
      const detailsTable = $(tables[1]);
      
      detailsTable.find("tbody tr, tr:not(:first-child)").each((i, row) => {
        const cells = $(row).find("td");
        if (cells.length >= 8) {
          courseDetails.push({
            courseCode: $(cells[0]).text().trim(),
            courseName: $(cells[1]).text().trim(),
            room: $(cells[2]).text().trim(),
            credits: parseInt($(cells[3]).text().trim()) || 0,
            type: $(cells[4]).text().trim(),
            category: $(cells[5]).text().trim(),
            instructor: $(cells[6]).text().trim(),
            schedule: $(cells[7]).text().trim(),
          });
        }
      });
    }

    return { weeklySchedule, courseDetails };
  } catch (error) {
    console.error("[GITAM] Error fetching timetable:", error);
    return { weeklySchedule: [], courseDetails: [] };
  }
}

// =============================================================================
// Course Structure
// =============================================================================

export async function fetchCourseStructure(cookies: string[]): Promise<{
  semesters: { semester: number; courses: CourseStructure[] }[];
}> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/Getcourse_structurenew/`);
    const $ = cheerio.load(response.data);
    
    const semesters: { semester: number; courses: CourseStructure[] }[] = [];
    
    $("table").each((semIndex, table) => {
      const courses: CourseStructure[] = [];
      
      $(table).find("tbody tr, tr:not(:first-child)").each((i, row) => {
        const cells = $(row).find("td");
        if (cells.length >= 6) {
          const courseCode = $(cells[0]).text().trim();
          if (courseCode && courseCode.match(/^[A-Z]{4}\d{4}/)) {
            courses.push({
              courseCode,
              courseName: $(cells[1]).text().trim(),
              courseType: $(cells[2]).text().trim(),
              category: $(cells[3]).text().trim(),
              audit: $(cells[4]).text().trim(),
              credits: parseInt($(cells[5]).text().trim()) || 0,
            });
          }
        }
      });

      if (courses.length > 0) {
        semesters.push({ semester: semIndex + 1, courses });
      }
    });

    return { semesters };
  } catch (error) {
    console.error("[GITAM] Error fetching course structure:", error);
    return { semesters: [] };
  }
}

// =============================================================================
// Results / Grades
// =============================================================================

export async function fetchGradeCardList(cookies: string[]): Promise<SemesterResult[]> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/Onlinegradecard`);
    const $ = cheerio.load(response.data);
    
    const results: SemesterResult[] = [];
    
    $("table tbody tr").each((i, row) => {
      const cells = $(row).find("td");
      if (cells.length >= 4) {
        const branch = $(cells[0]).text().trim();
        const semester = parseInt($(cells[1]).text().trim()) || 0;
        const process = $(cells[2]).text().trim();
        const examDate = $(cells[3]).text().trim();
        
        if (semester > 0 && semester < 20) {
          results.push({ branch, semester, process, examDate });
        }
      }
    });

    return results;
  } catch (error) {
    console.error("[GITAM] Error fetching grade card list:", error);
    return [];
  }
}

export async function fetchAcademicTrack(cookies: string[]): Promise<{
  cgpa: number;
  sgpaHistory: { semester: number; sgpa: number; credits: number }[];
}> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetAcademictrack`);
    const $ = cheerio.load(response.data);
    
    let cgpa = 0;
    const sgpaHistory: { semester: number; sgpa: number; credits: number }[] = [];
    
    const text = $("body").text();
    const cgpaMatch = text.match(/CGPA[:\s]*(\d+\.?\d*)/i);
    if (cgpaMatch) {
      cgpa = parseFloat(cgpaMatch[1]);
    }
    
    $("table tr").each((i, row) => {
      const cells = $(row).find("td");
      if (cells.length >= 3) {
        const semester = parseInt($(cells[0]).text().trim()) || 0;
        const sgpa = parseFloat($(cells[1]).text().trim()) || 0;
        const credits = parseFloat($(cells[2]).text().trim()) || 0;
        
        if (semester > 0 && sgpa > 0) {
          sgpaHistory.push({ semester, sgpa, credits });
        }
      }
    });

    return { cgpa, sgpaHistory };
  } catch (error) {
    console.error("[GITAM] Error fetching academic track:", error);
    return { cgpa: 0, sgpaHistory: [] };
  }
}

// =============================================================================
// Fees
// =============================================================================

export async function fetchFees(cookies: string[]): Promise<FeeData> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/Fees`);
    const $ = cheerio.load(response.data);
    
    const feeData: FeeData = {
      tuitionFees: [],
      otherFees: [],    // Hostel fees
      examFees: [],     // Admission fees
      placementFees: [],
    };

    const tables = $("table");
    console.log("[GITAM] Found", tables.length, "fee tables");
    
    tables.each((tableIndex, table) => {
      const payments: FeePayment[] = [];
      
      $(table).find("tbody tr").each((i, row) => {
        const cells = $(row).find("td");
        const firstCellText = $(cells[0]).text().trim();
        
        // Skip "No data available" rows
        if (firstCellText === "No data available" || cells.length < 3) {
          return;
        }
        
        // Most tables have: Transaction ID | Payment date | Amount/Total fee
        // Admission has: Transaction ID | Payment date | Payment status | Amount
        const transactionId = firstCellText;
        const paymentDate = $(cells[1]).text().trim();
        
        let amount = 0;
        let status = undefined;
        
        if (cells.length >= 4) {
          // Has status column (Admission fees)
          status = $(cells[2]).text().trim();
          amount = parseInt($(cells[3]).text().replace(/[^\d]/g, "")) || 0;
        } else {
          // No status column (Tuition/Hostel)
          amount = parseInt($(cells[2]).text().replace(/[^\d]/g, "")) || 0;
        }
        
        if (transactionId && amount > 0) {
          payments.push({
            transactionId,
            paymentDate,
            amount,
            status,
          });
        }
      });

      // Assign based on table order: Hostel, Tuition, Admission, Exam, Placement
      if (tableIndex === 0) feeData.otherFees = payments;      // Hostel
      else if (tableIndex === 1) feeData.tuitionFees = payments; // Tuition  
      else if (tableIndex === 2) feeData.examFees = payments;    // Admission
      else if (tableIndex === 3) feeData.placementFees = payments;
    });

    console.log("[GITAM] Parsed fees:", {
      tuition: feeData.tuitionFees.length,
      hostel: feeData.otherFees.length,
      admission: feeData.examFees.length,
    });

    return feeData;
  } catch (error) {
    console.error("[GITAM] Error fetching fees:", error);
    return { tuitionFees: [], otherFees: [], examFees: [], placementFees: [] };
  }
}

// =============================================================================
// Notices / Announcements
// =============================================================================

export async function fetchNotices(cookies: string[]): Promise<Notice[]> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetNoticeboard`);
    const $ = cheerio.load(response.data);
    
    const notices: Notice[] = [];
    
    // GITAM noticeboard uses .snote ul li structure
    // Each li contains: h3 with date Label, p with content Label, and optionally a link
    $(".snote ul li").each((i, item) => {
      const dateText = $(item).find("h3 Label, h3").first().text().trim();
      const contentText = $(item).find("p Label#Label4, p").first().text().trim();
      const link = $(item).find("a").attr("href");
      const linkText = $(item).find("a").text().trim();
      
      if (contentText && contentText.length > 3) {
        notices.push({
          title: contentText.substring(0, 100),
          date: dateText || "",
          content: contentText,
          link: link || undefined,
        });
      }
    });

    // Fallback: try other common selectors
    if (notices.length === 0) {
      $(".notice-item, .inner, li").each((i, item) => {
        const title = $(item).find("a, .title, strong").first().text().trim();
        const content = $(item).text().trim();
        const link = $(item).find("a").attr("href");
        const dateMatch = content.match(/(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}|\d{1,2}\s+\w+\s+\d{4})/);
        
        if (title && title.length > 3 && title !== "details...") {
          notices.push({
            title,
            date: dateMatch ? dateMatch[1] : "",
            content: content.replace(title, "").trim().substring(0, 200),
            link,
          });
        }
      });
    }

    return notices;
  } catch (error) {
    console.error("[GITAM] Error fetching notices:", error);
    return [];
  }
}

// =============================================================================
// Faculty
// =============================================================================

export function getStaffPhotoUrl(employeeId: string): string {
  return `https://gstaff.gitam.edu/img1.aspx?empid=${employeeId}`;
}

/** Served through our own route so the upstream photo host stays off the client. */
export function getStudentPhotoUrl(registrationNumber: string): string {
  return `/api/student/photo?regdno=${encodeURIComponent(registrationNumber)}`;
}

export async function fetchFacultyFromTimetable(cookies: string[]): Promise<FacultyInfo[]> {
  try {
    const { courseDetails } = await fetchTimetable(cookies);
    
    const facultyMap = new Map<string, FacultyInfo>();
    
    courseDetails.forEach(course => {
      if (course.instructor && !facultyMap.has(course.instructor)) {
        const name = course.instructor;
        facultyMap.set(name, {
          name,
          employeeId: "",
          designation: "Faculty",
          department: course.category,
          photoUrl: "",
        });
      }
    });

    return Array.from(facultyMap.values());
  } catch (error) {
    console.error("[GITAM] Error fetching faculty from timetable:", error);
    return [];
  }
}

// =============================================================================
// Scholarship
// =============================================================================

export async function fetchScholarship(cookies: string[]): Promise<{
  scholarships: { name: string; amount: number; status: string }[];
}> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/Getscholarship/`);
    const $ = cheerio.load(response.data);
    
    const scholarships: { name: string; amount: number; status: string }[] = [];
    
    $("table tr").each((i, row) => {
      const cells = $(row).find("td");
      if (cells.length >= 3) {
        const name = $(cells[0]).text().trim();
        const amount = parseInt($(cells[1]).text().replace(/[^\d]/g, "")) || 0;
        const status = $(cells[2]).text().trim();
        
        if (name) {
          scholarships.push({ name, amount, status });
        }
      }
    });

    return { scholarships };
  } catch (error) {
    console.error("[GITAM] Error fetching scholarship:", error);
    return { scholarships: [] };
  }
}

// =============================================================================
// Permissions / Leave
// =============================================================================

export async function fetchPermissions(cookies: string[]): Promise<{
  pending: { reason: string; type: string; date: string }[];
  approved: { reason: string; type: string; date: string; approvedBy: string }[];
  rejected: { reason: string; type: string; date: string }[];
}> {
  try {
    const client = createGitamClient(cookies);
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetPermissions`);
    const $ = cheerio.load(response.data);
    
    const pending: { reason: string; type: string; date: string }[] = [];
    const approved: { reason: string; type: string; date: string; approvedBy: string }[] = [];
    const rejected: { reason: string; type: string; date: string }[] = [];
    
    const tables = $("table");
    
    tables.each((tableIndex, table) => {
      $(table).find("tbody tr").each((i, row) => {
        const cells = $(row).find("td");
        if (cells.length >= 4) {
          const reason = $(cells[1]).text().trim();
          const type = $(cells[2]).text().trim();
          const date = $(cells[3]).text().trim();
          
          if (tableIndex === 0) {
            pending.push({ reason, type, date });
          } else if (tableIndex === 1) {
            approved.push({ 
              reason, 
              type, 
              date, 
              approvedBy: $(cells[4])?.text().trim() || "" 
            });
          } else if (tableIndex === 2) {
            rejected.push({ reason, type, date });
          }
        }
      });
    });

    return { pending, approved, rejected };
  } catch (error) {
    console.error("[GITAM] Error fetching permissions:", error);
    return { pending: [], approved: [], rejected: [] };
  }
}

// =============================================================================
// Export All
// =============================================================================

export default {
  authenticateWithGitam,
  fetchStudentProfile,
  fetchAttendance,
  fetchTimetable,
  fetchCourseStructure,
  fetchGradeCardList,
  fetchAcademicTrack,
  fetchFees,
  fetchNotices,
  fetchFacultyFromTimetable,
  fetchScholarship,
  fetchPermissions,
  getStaffPhotoUrl,
  getStudentPhotoUrl,
};
