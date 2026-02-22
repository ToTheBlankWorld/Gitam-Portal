import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// REQUEST TIMEOUT (ms)
const FETCH_TIMEOUT = 8000; // 8 second timeout per request
const TOTAL_TIMEOUT = 25000; // 25 second total timeout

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

function getYearFromRegNo(regNo: string): number {
  if (regNo.startsWith("VU22")) return 2022;
  const match = regNo.match(/^(\d{4})/);
  return match ? parseInt(match[1]) : 2023;
}

function getSessionalStartSem(regNo: string): number {
  const year = getYearFromRegNo(regNo);
  const currentYear = 2026;
  return (currentYear - year) * 2 - 1;
}

async function fetchSessionalResults(userId: string, semester: number): Promise<SemesterData | null> {
  try {
    const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${semester}&userid=${userId}`;
    const response = await fetchWithTimeout(url);
    
    if (!response.ok) return null;
    const data = await response.json();
    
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
    
    if (subjects.length === 0 && !performance) return null;
    return { semester, subjects, performance };
  } catch (error) {
    return null;
  }
}

async function fetchRegularResults(userId: string, semester: number): Promise<SemesterData | null> {
  try {
    const url = `https://gstudent.gitam.edu/Home/getsubjectslist?semester=${semester}&userid=${userId}`;
    const response = await fetchWithTimeout(url);
    
    if (!response.ok) return null;
    const data = await response.json();
    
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
    
    if (subjects.length === 0 && !performance) return null;
    return { semester, subjects, performance };
  } catch (error) {
    return null;
  }
}

async function fetchInternalMarks(userId: string, semester: number): Promise<InternalMark[]> {
  try {
    const endpoint = `https://gstudent.gitam.edu/Home/GetInternalmarksmasterdirect?semester=Semester%20${semester}&userid=${userId}`;
    const response = await fetchWithTimeout(endpoint);
    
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
    return [];
  }
}

async function fetchExternalMarks(userId: string, semester: number): Promise<ExternalMark[]> {
  try {
    const endpoint = `https://gstudent.gitam.edu/Home/getexternalmarksnewdirect?semester=Semester%20${semester}&userid=${userId}`;
    const response = await fetchWithTimeout(endpoint);
    
    if (!response.ok) return [];
    const data = await response.json();
    
    if (!Array.isArray(data)) return [];
    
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
        
        if (item.credits && item.credits !== "0") {
          entry.credits = item.credits;
        }
      }
    }
    
    return Array.from(subjectMap.values());
  } catch (error) {
    return [];
  }
}

async function fetchSupplyResults(userId: string): Promise<SupplyData | null> {
  // OPTIMIZED: Fetch 3 supply semesters in parallel instead of sequential
  const supplyPromises = [95, 96, 97].map(async (sem) => {
    try {
      const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${sem}&userid=${userId}`;
      const response = await fetchWithTimeout(url, {}, 3000); // Shorter timeout for supply
      
      if (!response.ok) return null;
      const data = await response.json();
      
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
      
      if (subjects.length > 0) {
        return { subjects, performance };
      }
      return null;
    } catch (error) {
      return null;
    }
  });

  const supplyResults = await Promise.all(supplyPromises);
  return supplyResults.find(r => r !== null) || null;
}

async function fetchCurrentSemester(userId: string): Promise<number> {
  try {
    const url = `https://sojrenjwwlfmbexxiqop.supabase.co/functions/v1/dynamic-worker?endpoint=getprofile&regdno=${userId}`;
    const response = await fetchWithTimeout(url, {
      headers: {
        "Authorization": `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvanJlbmp3d2xmbWJleHhpcW9wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg3NDE0OTEsImV4cCI6MjA4NDMxNzQ5MX0.69w-zuFr3kvmQB7qatApa3jCcY-q4ZAo5d1OgR3r__k`,
        "Content-Type": "application/json",
      },
    }, 5000);
    
    if (!response.ok) return 4;
    const data = await response.json();
    
    if (data.success && data.profile && Array.isArray(data.profile) && data.profile.length > 0) {
      const profile = data.profile[0];
      if (profile && profile.curr_sem) {
        const currSem = parseInt(profile.curr_sem, 10);
        if (!isNaN(currSem) && currSem > 0) return currSem;
      }
    }
    return 4;
  } catch (error) {
    return 4;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const abortController = new AbortController();
  const totalTimeoutId = setTimeout(() => abortController.abort(), TOTAL_TIMEOUT);

  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");

    if (!userId) {
      return new Response(
        JSON.stringify({ success: false, error: "userId is required" }),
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

    // OPTIMIZED: Fetch current semester in parallel with supply results
    const [currentSemester, supplyData] = await Promise.all([
      fetchCurrentSemester(userId),
      fetchSupplyResults(userId),
    ]);

    results.currentSemester = currentSemester;
    results.supply = supplyData;
    if (supplyData?.performance?.cgpa) {
      results.latestCgpa = supplyData.performance.cgpa;
    }

    const sessionalStartSem = getSessionalStartSem(userId);
    const maxSubjectSem = Math.min(currentSemester, 6);

    // OPTIMIZED: Fetch all semesters 1-6 in parallel
    const semesterPromises = [];
    for (let sem = 1; sem <= maxSubjectSem; sem++) {
      if (sem < sessionalStartSem) {
        semesterPromises.push(
          fetchSessionalResults(userId, sem).then(data => ({ sem, data, type: 'regular' }))
        );
      } else {
        semesterPromises.push(
          Promise.all([
            fetchInternalMarks(userId, sem),
            fetchExternalMarks(userId, sem),
          ]).then(([internal, external]) => ({ sem, internal, external, type: 'marks' }))
        );
      }
    }

    // OPTIMIZED: Fetch semesters 7+ in parallel if they exist
    const maxSemester = Math.max(currentSemester, sessionalStartSem + 1);
    if (maxSemester >= 7) {
      for (let sem = 7; sem <= maxSemester; sem++) {
        semesterPromises.push(
          Promise.all([
            fetchInternalMarks(userId, sem),
            fetchExternalMarks(userId, sem),
          ]).then(([internal, external]) => ({ sem, internal, external, type: 'marks' }))
        );
      }
    }

    // Execute all semester fetches in parallel
    const semesterResults = await Promise.all(semesterPromises);

    // Process results
    for (const result of semesterResults) {
      if (result.type === 'regular' && result.data) {
        results.semesters.push(result.data);
        if (result.data.performance?.cgpa) {
          results.latestCgpa = result.data.performance.cgpa;
          results.totalCredits = result.data.performance.credits;
        }
      } else if (result.type === 'marks' && (result.internal.length > 0 || result.external.length > 0)) {
        results.sem5Plus.push({
          semester: result.sem,
          internal: result.internal,
          external: result.external,
        });
      }
    }

    clearTimeout(totalTimeoutId);

    return new Response(
      JSON.stringify(results),
      { 
        headers: { 
          ...corsHeaders, 
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=300", // Cache for 5 minutes
        } 
      }
    );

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
