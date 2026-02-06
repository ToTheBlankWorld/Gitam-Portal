import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper to remove null/empty values from objects
function cleanObject(obj: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (
      value !== null &&
      value !== undefined &&
      value !== "" &&
      value !== "/Date(-62135596800000)/" &&
      !(typeof value === "object" && "Ticks" in (value as Record<string, unknown>))
    ) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

// Interfaces
interface SessionalSubject {
  subject: string;
  code: string;
  grade: string;
}

interface SemesterPerformance {
  semester: string;
  sgpa: string;
  cgpa: string;
  credits: string;
}

interface SemesterData {
  semester: number;
  subjects: SessionalSubject[];
  performance: SemesterPerformance | null;
}

interface InternalMark {
  subject: string;
  code: string;
  internalMarks: string;
  internalGrade: string;
  sessional1: string;
  sessional2: string;
}

interface ExternalMark {
  subject: string;
  code: string;
  credits: string;
  type: string;
  category: string;
  s1Marks: string;
  s1Grade: string;
  s1Month: string;
  s1Year: string;
  s2Marks: string;
  s2Grade: string;
  s2Month: string;
  s2Year: string;
}

interface Sem5PlusData {
  semester: number;
  internal: InternalMark[];
  external: ExternalMark[];
}

interface SupplyResult {
  subject: string;
  code: string;
  grade: string;
  semester: string;
}

interface SupplyData {
  subjects: SupplyResult[];
  performance: SemesterPerformance | null;
}

interface ResultsResponse {
  success: boolean;
  currentSemester: number;
  semesters: SemesterData[];
  sem5Plus: Sem5PlusData[];
  supply: SupplyData | null;
  latestCgpa: string | null;
  totalCredits: string | null;
  error?: string;
}

// Helper: Extract year from registration number
function getYearFromRegNo(regNo: string): number {
  // Check if it starts with VU22 (4th year)
  if (regNo.startsWith("VU22")) {
    return 2022;
  }
  
  // Otherwise, look for 4-digit year at the start (2025, 2024, 2023, etc.)
  const match = regNo.match(/^(\d{4})/);
  if (match) {
    return parseInt(match[1]);
  }
  
  return 2023; // Default to 3rd year if not found
}

// Helper: Determine when sessional system starts for a student
function getSessionalStartSem(regNo: string): number {
  const year = getYearFromRegNo(regNo);
  const currentYear = 2026;
  return (currentYear - year) * 2 - 1;
}

// Helper: Check if a semester uses sessional system
function isSessionalSemester(regNo: string, semester: number): boolean {
  return semester >= getSessionalStartSem(regNo);
}

async function fetchSessionalResults(userId: string, semester: number): Promise<SemesterData | null> {
  try {
    const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${semester}&userid=${userId}`;
    const response = await fetch(url);
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    // Parse subjects - filter out nulls
    const subjects: SessionalSubject[] = [];
    if (data.lists && Array.isArray(data.lists)) {
      for (const item of data.lists) {
        if (item.Subject && item.SUBJECT_CODE && item.subject_grade) {
          subjects.push({
            subject: item.Subject,
            code: item.SUBJECT_CODE,
            grade: item.subject_grade,
          });
        }
      }
    }
    
    // Parse performance
    let performance: SemesterPerformance | null = null;
    if (data.performance && Array.isArray(data.performance) && data.performance.length > 0) {
      const perf = data.performance[0];
      if (perf.sgpa || perf.cgpa || perf.sem_credits) {
        performance = {
          semester: perf.SEMESTER || semester.toString(),
          sgpa: perf.sgpa || "",
          cgpa: perf.cgpa || "",
          credits: perf.sem_credits || "",
        };
      }
    }
    
    // Only return if we have data
    if (subjects.length === 0 && !performance) return null;
    
    return {
      semester,
      subjects,
      performance,
    };
  } catch (error) {
    console.error(`Error fetching sessional semester ${semester}:`, error);
    return null;
  }
}

async function fetchRegularResults(userId: string, semester: number): Promise<SemesterData | null> {
  try {
    const url = `https://gstudent.gitam.edu/Home/getsubjectslist?semester=${semester}&userid=${userId}`;
    const response = await fetch(url);
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    // Parse subjects - filter out nulls
    const subjects: SessionalSubject[] = [];
    if (data.lists && Array.isArray(data.lists)) {
      for (const item of data.lists) {
        if (item.Subject && item.SUBJECT_CODE && item.subject_grade) {
          subjects.push({
            subject: item.Subject,
            code: item.SUBJECT_CODE,
            grade: item.subject_grade,
          });
        }
      }
    }
    
    // Parse performance
    let performance: SemesterPerformance | null = null;
    if (data.performance && Array.isArray(data.performance) && data.performance.length > 0) {
      const perf = data.performance[0];
      if (perf.sgpa || perf.cgpa || perf.sem_credits) {
        performance = {
          semester: perf.SEMESTER || semester.toString(),
          sgpa: perf.sgpa || "",
          cgpa: perf.cgpa || "",
          credits: perf.sem_credits || "",
        };
      }
    }
    
    // Only return if we have data
    if (subjects.length === 0 && !performance) return null;
    
    return {
      semester,
      subjects,
      performance,
    };
  } catch (error) {
    console.error(`Error fetching regular semester ${semester}:`, error);
    return null;
  }
}

async function fetchInternalMarks(userId: string, semester: number, isSessional: boolean): Promise<InternalMark[]> {
  try {
    // Always use the direct endpoint for Sem 5+ - it contains all data
    const endpoint = `https://gstudent.gitam.edu/Home/GetInternalmarksmasterdirect?semester=Semester%20${semester}&userid=${userId}`;
    
    const response = await fetch(endpoint);
    
    if (!response.ok) return [];
    
    const data = await response.json();
    
    if (!Array.isArray(data)) return [];
    
    const results: InternalMark[] = [];
    for (const item of data) {
      if (item.SUBJECT_NAME && item.SUBJECT_CODE) {
        results.push({
          subject: item.SUBJECT_NAME,
          code: item.SUBJECT_CODE,
          internalMarks: item.MARKS || "",
          internalGrade: item.Grade || "",
          sessional1: item.S1 || "",
          sessional2: item.S2 || "",
        });
      }
    }
    
    return results;
  } catch (error) {
    console.error(`Error fetching internal marks for semester ${semester}:`, error);
    return [];
  }
}

async function fetchExternalMarks(userId: string, semester: number, isSessional: boolean): Promise<ExternalMark[]> {
  try {
    // Always use the direct endpoint - it contains all data for Sem 5+
    const endpoint = `https://gstudent.gitam.edu/Home/getexternalmarksnewdirect?semester=Semester%20${semester}&userid=${userId}`;
    
    const response = await fetch(endpoint);
    
    if (!response.ok) return [];
    
    const data = await response.json();
    
    if (!Array.isArray(data)) return [];
    
    // Group by subject code - each subject has S1 and S2 entries
    const subjectMap = new Map<string, ExternalMark>();
    
    for (const item of data) {
      if (item.SUBJECT_NAME && item.SUBJECT_CODE) {
        const code = item.SUBJECT_CODE;
        const assessmentType = item.AssesmentType || "";
        
        if (!subjectMap.has(code)) {
          subjectMap.set(code, {
            subject: item.SUBJECT_NAME,
            code: code,
            credits: item.credits || "",
            type: item.SUBJECT_TYPE || "",
            category: item.SUBJECT_CATEGORY || "",
            s1Marks: "",
            s1Grade: "",
            s1Month: "",
            s1Year: "",
            s2Marks: "",
            s2Grade: "",
            s2Month: "",
            s2Year: "",
          });
        }
        
        const entry = subjectMap.get(code)!;
        
        if (assessmentType === "S1") {
          entry.s1Marks = item.ext_mark || "";
          entry.s1Grade = item.Grade || "";
          entry.s1Month = item.Month || "";
          entry.s1Year = item.Year || "";
        } else if (assessmentType === "S2") {
          entry.s2Marks = item.ext_mark || "";
          entry.s2Grade = item.Grade || "";
          entry.s2Month = item.Month || "";
          entry.s2Year = item.Year || "";
        }
        
        // Update credits if available
        if (item.credits && item.credits !== "0") {
          entry.credits = item.credits;
        }
      }
    }
    
    return Array.from(subjectMap.values());
  } catch (error) {
    console.error(`Error fetching external marks for semester ${semester}:`, error);
    return [];
  }
}

async function fetchSupplyResults(userId: string): Promise<SupplyData | null> {
  // Check semester 99 and backwards (99, 98, 97... up to 10 numbers back)
  for (let sem = 99; sem >= 89; sem--) {
    try {
      const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${sem}&userid=${userId}`;
      const response = await fetch(url);
      
      if (!response.ok) continue;
      
      const data = await response.json();
      
      // Parse subjects
      const subjects: SupplyResult[] = [];
      if (data.lists && Array.isArray(data.lists)) {
        for (const item of data.lists) {
          if (item.Subject && item.SUBJECT_CODE && item.subject_grade) {
            subjects.push({
              subject: item.Subject,
              code: item.SUBJECT_CODE,
              grade: item.subject_grade,
              semester: item.SEMESTER || sem.toString(),
            });
          }
        }
      }
      
      // Parse performance
      let performance: SemesterPerformance | null = null;
      if (data.performance && Array.isArray(data.performance) && data.performance.length > 0) {
        const perf = data.performance[0];
        if (perf.sgpa || perf.cgpa || perf.sem_credits) {
          performance = {
            semester: perf.SEMESTER || sem.toString(),
            sgpa: perf.sgpa || "",
            cgpa: perf.cgpa || "",
            credits: perf.sem_credits || "",
          };
        }
      }
      
      // Return if we found supply data
      if (subjects.length > 0) {
        return { subjects, performance };
      }
    } catch (error) {
      console.error(`Error checking supply semester ${sem}:`, error);
      continue;
    }
  }
  
  return null;
}

// Fetch current semester from profile using the dynamic-worker edge function
async function fetchCurrentSemester(userId: string): Promise<number> {
  try {
    // Call the dynamic-worker edge function which has the cached profile data
    const url = `https://sojrenjwwlfmbexxiqop.supabase.co/functions/v1/dynamic-worker?endpoint=getprofile&regdno=${userId}`;
    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvanJlbmp3d2xmbWJleHhpcW9wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg3NDE0OTEsImV4cCI6MjA4NDMxNzQ5MX0.69w-zuFr3kvmQB7qatApa3jCcY-q4ZAo5d1OgR3r__k`,
        "Content-Type": "application/json",
      },
    });
    
    if (!response.ok) {
      console.error(`Dynamic worker API returned ${response.status}`);
      return 4; // Default to 4 if profile fetch fails
    }
    
    const data = await response.json();
    console.log(`[Results] Profile response:`, JSON.stringify(data).slice(0, 200));
    
    // Dynamic worker returns { success, profile: [...] }
    if (data.success && data.profile && Array.isArray(data.profile) && data.profile.length > 0) {
      const profile = data.profile[0];
      if (profile && profile.curr_sem) {
        const currSem = parseInt(profile.curr_sem, 10);
        console.log(`[Results] Parsed curr_sem from dynamic-worker: ${currSem}`);
        if (!isNaN(currSem) && currSem > 0) {
          return currSem;
        }
      }
    }
    
    return 4; // Default fallback
  } catch (error) {
    console.error("Error fetching current semester:", error);
    return 4;
  }
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");

    if (!userId) {
      return new Response(
        JSON.stringify({ success: false, error: "userId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[Results] Fetching results for userId: ${userId}`);

    // First, fetch current semester from profile
    const currentSemester = await fetchCurrentSemester(userId);
    console.log(`[Results] Current semester: ${currentSemester}`);

    // Determine when sessional system starts for this student
    const sessionalStartSem = getSessionalStartSem(userId);
    console.log(`[Results] Sessional system starts at semester: ${sessionalStartSem}`);

    const results: ResultsResponse = {
      success: true,
      currentSemester,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    };

    // Fetch semesters 1-6 with full subject data
    const maxSubjectSem = Math.min(currentSemester, 6);
    
    for (let sem = 1; sem <= maxSubjectSem; sem++) {
      if (sem < sessionalStartSem) {
        // Before sessional - fetch full subject data
        const subjectsData = await fetchSessionalResults(userId, sem);
        if (subjectsData) {
          results.semesters.push(subjectsData);
          if (subjectsData.performance?.cgpa) {
            results.latestCgpa = subjectsData.performance.cgpa;
            results.totalCredits = subjectsData.performance.credits;
          }
        }
      } else {
        // Sessional semester - fetch marks instead
        const [internal, external] = await Promise.all([
          fetchInternalMarks(userId, sem, true),
          fetchExternalMarks(userId, sem, true),
        ]);
        if (internal.length > 0 || external.length > 0) {
          results.sem5Plus.push({
            semester: sem,
            internal,
            external,
          });
        }
      }
    }

    // Fetch semesters 7+ (if they exist) with marks data
    const maxSemester = Math.max(currentSemester, sessionalStartSem + 1);
    if (maxSemester >= 7) {
      for (let sem = 7; sem <= maxSemester; sem++) {
        const [internal, external] = await Promise.all([
          fetchInternalMarks(userId, sem, true),
          fetchExternalMarks(userId, sem, true),
        ]);
        if (internal.length > 0 || external.length > 0) {
          results.sem5Plus.push({
            semester: sem,
            internal,
            external,
          });
        }
      }
    }

    // Fetch supply results
    const supplyData = await fetchSupplyResults(userId);
    if (supplyData) {
      results.supply = supplyData;
      // Update CGPA if supply has more recent data
      if (supplyData.performance?.cgpa) {
        results.latestCgpa = supplyData.performance.cgpa;
      }
    }

    console.log(`[Results] Found ${results.semesters.length} semesters, ${results.sem5Plus.length} sem5+ data, supply: ${results.supply ? "yes" : "no"}`);

    return new Response(
      JSON.stringify(results),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[Results] Error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error",
        currentSemester: 0,
        semesters: [],
        sem5Plus: [],
        supply: null,
        latestCgpa: null,
        totalCredits: null,
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});