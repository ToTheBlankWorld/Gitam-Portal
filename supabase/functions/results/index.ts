import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// REQUEST TIMEOUT (ms)
const FETCH_TIMEOUT = 8000; // 8 second timeout per request
const TOTAL_TIMEOUT = 30000; // 30 second total timeout

// Timeout wrapper
async function fetchWithTimeout(url: string, options = {}, timeout = FETCH_TIMEOUT) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Updated interfaces to include subject_credits
interface Subject {
  subject: string;
  code: string;
  grade: string;
  credits?: string; // New: real subject credits from the API
}

interface SemesterPerformance {
  semester: string;
  sgpa: string;
  cgpa: string;
  credits: string;
}

interface SemesterData {
  semester: number;
  subjects: Subject[];
  performance: SemesterPerformance | null;
}

interface InternalMark {
  subject: string;
  code: string;
  credits?: string; // New: real subject credits
  internalMarks: string;
  internalGrade: string;
}

interface ExternalMark {
  subject: string;
  code: string;
  credits?: string; // New: real subject credits
  type: string;
  category: string;
  marks: string;
  grade: string;
  examMonth?: string;
  examYear?: string;
  // S1/S2 sessional data
  s1Marks?: string;
  s1Grade?: string;
  s2Marks?: string;
  s2Grade?: string;
}

interface SessionalSubject {
  subject: string;
  code: string;
  grade: string;
  credits?: string;
  s1Marks?: string;
  s1Grade?: string;
  s2Marks?: string;
  s2Grade?: string;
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
  credits?: string;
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

function getYearFromRegNo(regNo: string): number {
  if (regNo.startsWith("VU22")) return 2022;
  const match = regNo.match(/^(\d{4})/);
  return match ? parseInt(match[1]) : 2023;
}

// Determine when sessional system starts for a batch
// 2023 batch: Sem 5, 2024 batch: Sem 3, 2025 batch: Sem 1
function getSessionalStartSemester(regNo: string): number {
  const year = getYearFromRegNo(regNo);
  if (year >= 2025) return 1;  // Sem 1 onwards
  if (year >= 2024) return 3;  // Sem 3 onwards
  return 5;  // Sem 5 onwards (2023 and earlier)
}

// Calculate SGPA using real subject credits from the new API
function calculateSGPA(subjects: Array<{ grade: string; credits?: string }>): string {
  if (!subjects || subjects.length === 0) return "";

  // GITAM Grading Scale - includes O (Outstanding) and S (Superior)
  const gradePoints: { [key: string]: number } = {
    "O": 4.0,      // Outstanding
    "A+": 4.0,     // Excellent
    "A": 3.7,      // Very Good
    "A-": 3.3,     // Good
    "B+": 3.0,     // Good
    "B": 2.7,       // Satisfactory
    "B-": 2.3,     // Satisfactory
    "C+": 2.0,     // Average
    "C": 1.7,      // Average
    "C-": 1.3,     // Average
    "D": 1.0,      // Pass
    "F": 0.0,      // Fail
    "S": 4.0,      // Superior (treated as O)
  };

  let totalGradePoints = 0;
  let totalCredits = 0;

  for (const subject of subjects) {
    const grade = subject.grade?.trim().toUpperCase() || "";
    const credits = parseFloat(subject.credits || "0") || 0;

    const gradePoint = gradePoints[grade] ?? 0;
    totalGradePoints += gradePoint * credits;
    totalCredits += credits;
  }

  if (totalCredits === 0) return "";

  const sgpa = (totalGradePoints / totalCredits).toFixed(2);
  return sgpa;
}

// Fetch semester marks from new API (for semesters BEFORE sessional system)
async function fetchSemesterMarks(regdno: string, sessionalStartSem: number): Promise<Map<number, SemesterData>> {
  const semesterMap = new Map<number, SemesterData>();

  try {
    const url = `https://glearn.gitam.edu/Student/getsemmarksdata?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchSemesterMarks failed with status ${response.status}`);
      return semesterMap;
    }
    const data = await response.json();

    if (!Array.isArray(data)) return semesterMap;

    // Group by semester, also extract performance metrics
    const semesterGrouped = new Map<number, { subjects: Subject[]; sgpa?: string; cgpa?: string; semCredits?: string }>();

    for (const item of data) {
      if (item.subjectname && item.subjectcode && item.grade) {
        const semester = parseInt(item.semester || "0", 10);
        // Only process semesters BEFORE sessional starts
        if (semester === 0 || semester >= sessionalStartSem) continue;

        if (!semesterGrouped.has(semester)) {
          semesterGrouped.set(semester, { subjects: [] });
        }

        const semData = semesterGrouped.get(semester)!;
        semData.subjects.push({
          subject: item.subjectname,
          code: item.subjectcode,
          grade: item.grade,
          credits: item.subject_credits || "", // Real credits from API
        });

        // Extract pre-calculated SGPA and CGPA from first item (same for all items in semester)
        if (!semData.sgpa && item.sgpa) {
          semData.sgpa = item.sgpa.toString();
        }
        if (!semData.cgpa && item.cgpa) {
          semData.cgpa = item.cgpa.toString();
        }
        if (!semData.semCredits && item.semestercredits) {
          semData.semCredits = item.semestercredits.toString();
        }
      }
    }

    // Convert to SemesterData format
    for (const [semester, semData] of semesterGrouped.entries()) {
      if (semData.subjects.length > 0) {
        // Use pre-calculated SGPA from API (don't recalculate)
        const performance: SemesterPerformance = {
          semester: semester.toString(),
          sgpa: semData.sgpa || "",
          cgpa: semData.cgpa || "",
          credits: semData.semCredits || "",
        };
        
        semesterMap.set(semester, {
          semester,
          subjects: semData.subjects,
          performance: performance.sgpa ? performance : null,
        });
      }
    }

    return semesterMap;
  } catch (error) {
    console.error("[Results] Error in fetchSemesterMarks:", error);
    return semesterMap;
  }
}

// Extract assessment data from semester marks response
function extractAssessmentData(data: any[]): { cgpa: string; currentSemester: number } {
  if (!Array.isArray(data) || data.length === 0) {
    return { cgpa: "", currentSemester: 4 };
  }

  let cgpa = "";
  let currentSemester = 4;

  // Get CGPA from first item
  if (data[0]?.cgpa) {
    cgpa = data[0].cgpa.toString();
  }

  // Find max semester from all items
  const semesters = new Set<number>();
  for (const item of data) {
    if (item.semester) {
      const sem = parseInt(item.semester, 10);
      if (!isNaN(sem) && sem > 0) {
        semesters.add(sem);
      }
    }
  }

  if (semesters.size > 0) {
    currentSemester = Math.max(...Array.from(semesters));
  }

  return { cgpa, currentSemester };
}

// Fetch internal marks from old API for sessional semesters (using working "direct" endpoint)
async function fetchInternalMarksOldAPI(regdno: string, semester: number): Promise<{ map: Map<string, { grade: string; marks: string }>; rawResponse?: string; itemCount?: number }> {
  const internalMap = new Map<string, { grade: string; marks: string }>();
  let rawResponse = "";
  let itemCount = 0;

  try {
    // Use the "direct" endpoint variant that actually works
    const url = `https://gstudent.gitam.edu/Home/GetInternalmarksmasterdirect?semester=Semester%20${semester}&userid=${regdno}`;
    
    // NOTE: Old API doesn't require token headers - direct endpoints work without auth
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchInternalMarksOldAPI failed for sem ${semester} with status ${response.status}`);
      return { map: internalMap, rawResponse: `HTTP ${response.status}`, itemCount: 0 };
    }
    
    // Get response as text first to check if it's JSON
    const text = await response.text();
    
    if (!text.startsWith('[') && !text.startsWith('{')) {
      rawResponse = text.slice(0, 500);
      return { map: internalMap, rawResponse: `HTML response: ${text.slice(0, 100)}...`, itemCount: 0 };
    }
    
    const data = JSON.parse(text);
    rawResponse = JSON.stringify(data).slice(0, 500);

    if (!Array.isArray(data)) {
      return { map: internalMap, rawResponse: `Not array: ${typeof data}`, itemCount: 0 };
    }

    itemCount = data.length;

    // Map field names from old API (SUBJECT_CODE, MARKS, Grade)
    for (const item of data) {
      const code = item.SUBJECT_CODE || item.subjectcode || item.subject_code;
      const grade = item.Grade || item.grade || item.InternalGrade || item.internal_grade;
      const marks = item.MARKS || item.marks || item.internal_marks || "";
      
      if (code && grade) {
        internalMap.set(code, { grade, marks });
      }
    }

    return { map: internalMap, rawResponse, itemCount };
  } catch (error) {
    console.error(`[Results] Error in fetchInternalMarksOldAPI for sem ${semester}:`, error);
    return { map: internalMap, rawResponse: `Error: ${error instanceof Error ? error.message : "unknown"}`, itemCount };
  }
}

// Fetch internal marks for sem 5+
async function fetchInternalMarks(regdno: string): Promise<Map<number, InternalMark[]>> {
  const internalMap = new Map<number, InternalMark[]>();

  try {
    const url = `https://glearn.gitam.edu/Student/Getinternalmarks?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchInternalMarks failed with status ${response.status}`);
      return internalMap;
    }
    const data = await response.json();

    if (!Array.isArray(data)) return internalMap;

    // Group by semester
    const semesterGrouped = new Map<number, InternalMark[]>();

    for (const item of data) {
      if (item.subjectname && item.subjectcode) {
        const semester = parseInt(item.semester || "0", 10);
        if (semester < 5) continue; // Internal marks are for sem 5+

        if (!semesterGrouped.has(semester)) {
          semesterGrouped.set(semester, []);
        }

        semesterGrouped.get(semester)!.push({
          subject: item.subjectname,
          code: item.subjectcode,
          credits: item.subject_credits || "", // New: real credits
          internalMarks: item.internal_marks || "",
          internalGrade: item.internal_grade || "",
        });
      }
    }

    return semesterGrouped;
  } catch (error) {
    console.error("[Results] Error in fetchInternalMarks:", error);
    return internalMap;
  }
}

// Parse external marks from semester marks data (for sem 5+)
async function fetchExternalMarks(regdno: string): Promise<Map<number, ExternalMark[]>> {
  const externalMap = new Map<number, ExternalMark[]>();

  try {
    const url = `https://glearn.gitam.edu/Student/getsemmarksdata?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) return externalMap;
    const data = await response.json();

    if (!Array.isArray(data)) return externalMap;

    // Group by semester for sem 5+
    const semesterGrouped = new Map<number, ExternalMark[]>();

    for (const item of data) {
      if (item.subjectname && item.subjectcode) {
        const semester = parseInt(item.semester || "0", 10);
        if (semester < 5) continue; // External marks are for sem 5+

        if (!semesterGrouped.has(semester)) {
          semesterGrouped.set(semester, []);
        }

        semesterGrouped.get(semester)!.push({
          subject: item.subjectname,
          code: item.subjectcode,
          credits: item.subject_credits || "", // New: real credits
          type: item.subject_type || "",
          category: item.subject_category || "",
          marks: item.external_marks || item.grade || "",
          grade: item.grade || "",
          examMonth: item.exam_month || "",
          examYear: item.exam_year || "",
        });
      }
    }

    return semesterGrouped;
  } catch (error) {
    console.error("[Results] Error in fetchExternalMarks:", error);
    return externalMap;
  }
}

// Fetch Semester data from Assessment endpoint (for semesters FROM sessional system onwards)
async function fetchSem5Plus(regdno: string, sessionalStartSem: number): Promise<Map<number, SemesterData>> {
  const semesterMap = new Map<number, SemesterData>();

  try {
    const url = `https://glearn.gitam.edu/Student/Student_assessement?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchSem5Plus failed with status ${response.status}`);
      return semesterMap;
    }
    const data = await response.json();

    if (!Array.isArray(data)) return semesterMap;

    // Group by semester, then by subject code to merge S1/S2
    const semesterGrouped = new Map<number, { subjects: Map<string, any>; sgpa?: string; cgpa?: string; semCredits?: string }>();

    for (const item of data) {
      if (item.subjectname && item.subjectcode) {
        const semester = parseInt(item.semester || "0", 10);
        // Only process semesters FROM sessional start onwards
        if (semester < sessionalStartSem) continue;

        if (!semesterGrouped.has(semester)) {
          semesterGrouped.set(semester, { subjects: new Map() });
        }

        const semData = semesterGrouped.get(semester)!;
        const subjectCode = item.subjectcode;

        // If subject doesn't exist, create it
        if (!semData.subjects.has(subjectCode)) {
          semData.subjects.set(subjectCode, {
            subject: item.subjectname,
            code: item.subjectcode,
            grade: item.grade || "",
            credits: item.subject_credits || "",
            internal: item.internal_grade || "",
            s1Marks: "",
            s1Grade: "",
            s2Marks: "",
            s2Grade: "",
          });
        }

        const subject = semData.subjects.get(subjectCode)!;

        // Merge S1/S2 data based on assestype field
        if (item.assestype === "S1" || item.assesmenttype === "S1") {
          subject.s1Marks = item.marks || "";
          subject.s1Grade = item.grade || "";
        } else if (item.assestype === "S2" || item.assesmenttype === "S2") {
          subject.s2Marks = item.marks || "";
          subject.s2Grade = item.grade || "";
        }

        // Extract pre-calculated SGPA and CGPA
        if (!semData.sgpa && item.sgpa) {
          semData.sgpa = item.sgpa.toString();
        }
        if (!semData.cgpa && item.cgpa) {
          semData.cgpa = item.cgpa.toString();
        }
        if (!semData.semCredits && item.sem_credits) {
          semData.semCredits = item.sem_credits.toString();
        }
      }
    }

    // Convert to SemesterData format
    for (const [semester, semData] of semesterGrouped.entries()) {
      if (semData.subjects.size > 0) {
        const subjects = Array.from(semData.subjects.values()) as SessionalSubject[];
        const performance: SemesterPerformance = {
          semester: semester.toString(),
          sgpa: semData.sgpa || "",
          cgpa: semData.cgpa || "",
          credits: semData.semCredits || "",
        };
        
        semesterMap.set(semester, {
          semester,
          subjects,
          performance: performance.sgpa ? performance : null,
        });
      }
    }

    return semesterMap;
  } catch (error) {
    console.error("[Results] Error in fetchSem5Plus:", error);
    return semesterMap;
  }
}

// Fetch backlogs/supply results
async function fetchSupplyResults(userId: string): Promise<SupplyData | null> {
  // Check semesters 99 down to 89 for supply/re-exam results
  for (let sem = 99; sem >= 89; sem--) {
    try {
      const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${sem}&userid=${userId}`;
      const response = await fetchWithTimeout(url, {}, 5000);

      if (!response.ok) continue;

      const data = await response.json();

      // Parse subjects from lists array
      const subjects: SupplyResult[] = [];
      if (data.lists && Array.isArray(data.lists)) {
        for (const item of data.lists) {
          if (item.Subject && item.SUBJECT_CODE && item.subject_grade) {
            subjects.push({
              subject: item.Subject,
              code: item.SUBJECT_CODE,
              grade: item.subject_grade || "",
              credits: item.CREDIT || "",
              semester: item.SEMESTER || sem.toString(),
            });
          }
        }
      }

      // Parse performance data if available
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
        return { 
          subjects, 
          performance: performance || {
            semester: sem.toString(),
            sgpa: calculateSGPA(subjects),
            cgpa: "",
            credits: subjects.reduce((sum, s) => sum + (parseFloat(s.credits || "0") || 0), 0).toString(),
          }
        };
      }
    } catch (error) {
      console.error(`[Results] Error checking supply semester ${sem}:`, error);
      continue;
    }
  }

  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const totalTimeoutId = setTimeout(() => {
    console.error("[Results] Total timeout reached");
  }, TOTAL_TIMEOUT);

  try {
    const url = new URL(req.url);
    const regdno = url.searchParams.get("regdno") || url.searchParams.get("userId");

    if (!regdno) {
      return new Response(
        JSON.stringify({ success: false, error: "regdno or userId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: ResultsResponse = {
      success: true,
      currentSemester: 4,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    };

    // Determine sessional start semester based on batch year
    const sessionalStartSem = getSessionalStartSemester(regdno);

    // Fetch data from multiple endpoints
    const [semesterMarksMap, sem5PlusMap, supplyData] = await Promise.all([
      fetchSemesterMarks(regdno, sessionalStartSem),
      fetchSem5Plus(regdno, sessionalStartSem),
      fetchSupplyResults(regdno),
    ]);
    
    results.supply = supplyData;

    // Extract assessment data from semester marks (semesters 1-4)
    const rawData = Array.from(semesterMarksMap.values()).flatMap(sem => 
      sem.subjects.map(subj => ({ 
        ...subj,
        semester: sem.semester,
        cgpa: sem.performance?.cgpa
      }))
    );
    
    const assessmentData = { 
      cgpa: rawData.length > 0 ? rawData[0].cgpa : "", 
      currentSemester: Math.max(...Array.from(semesterMarksMap.keys()), ...Array.from(sem5PlusMap.keys()), 4)
    };

    results.currentSemester = assessmentData.currentSemester;

    // Process semesters BEFORE sessional starts: use simple view from getsemmarksdata
    for (let sem = 1; sem < sessionalStartSem; sem++) {
      const semData = semesterMarksMap.get(sem);
      if (semData) {
        // Update CGPA if available
        if (assessmentData.cgpa && semData.performance) {
          semData.performance.cgpa = assessmentData.cgpa;
        }
        results.semesters.push(semData);

        // Track latest CGPA and credits
        if (semData.performance?.cgpa) {
          results.latestCgpa = semData.performance.cgpa;
          results.totalCredits = semData.performance.credits;
        }
      }
    }

    // Process semesters FROM sessional start onwards: use detailed S1/S2 view from Student_assessement
    for (let sem = sessionalStartSem; sem <= results.currentSemester; sem++) {
      const semData = sem5PlusMap.get(sem);
      if (semData && semData.subjects.length > 0) {
        // Fetch internal marks from old API for this semester
        const internalResult = await fetchInternalMarksOldAPI(regdno, sem);
        const internalMarksMap = internalResult.map;
        
        // Convert SessionalSubject to internal/external format for frontend
        const sesionalSubjects = semData.subjects as SessionalSubject[];
        
        // Build internal and external marks from sessional subjects
        const internalMarks: InternalMark[] = [];
        const externalMarks: ExternalMark[] = [];
        
        for (const subject of sesionalSubjects) {
          const internalData = internalMarksMap.get(subject.code);
          
          // Internal mark
          internalMarks.push({
            subject: subject.subject,
            code: subject.code,
            credits: subject.credits || "",
            internalMarks: internalData?.marks || "",
            internalGrade: internalData?.grade || "",
          });
          
          // External marks with S1/S2 data
          externalMarks.push({
            subject: subject.subject,
            code: subject.code,
            credits: subject.credits || "",
            type: "",
            category: "",
            marks: subject.s2Marks || subject.s1Marks || "",
            grade: subject.grade || "",
            s1Marks: subject.s1Marks || "",
            s1Grade: subject.s1Grade || "",
            s2Marks: subject.s2Marks || "",
            s2Grade: subject.s2Grade || "",
          });
        }
        
        results.sem5Plus.push({
          semester: sem,
          internal: internalMarks,
          external: externalMarks,
        });

        // Track latest CGPA and credits
        if (semData.performance?.cgpa) {
          results.latestCgpa = semData.performance.cgpa;
          results.totalCredits = semData.performance.credits;
        }
      }
    }

    clearTimeout(totalTimeoutId);

    return new Response(JSON.stringify(results), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (error) {
    clearTimeout(totalTimeoutId);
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
