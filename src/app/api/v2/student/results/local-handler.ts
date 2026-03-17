// Local results handler for development (when edge function isn't deployed)

const FETCH_TIMEOUT = 8000;

interface Subject {
  subject: string;
  code: string;
  grade: string;
  credits?: string;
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

interface SessionalSubject {
  subject: string;
  code: string;
  grade: string;
  credits?: string;
  internal?: string;
  internalMarks?: string;
  s1Marks?: string;
  s1Grade?: string;
  s2Marks?: string;
  s2Grade?: string;
}

interface InternalMark {
  subject: string;
  code: string;
  credits?: string;
  internalMarks: string;
  internalGrade: string;
}

interface ExternalMark {
  subject: string;
  code: string;
  credits?: string;
  type: string;
  category: string;
  marks: string;
  grade: string;
  s1Marks?: string;
  s1Grade?: string;
  s2Marks?: string;
  s2Grade?: string;
}

interface Sem5PlusData {
  semester: number;
  internal: InternalMark[];
  external: ExternalMark[];
  performance?: {
    semester: string;
    sgpa: string;
    cgpa: string;
    credits: string;
  };
}

interface ResultsResponse {
  success: boolean;
  currentSemester: number;
  semesters: SemesterData[];
  sem5Plus: Sem5PlusData[];
  supply: any | null;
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

async function fetchWithTimeout(url: string, timeout = FETCH_TIMEOUT, options: Record<string, any> = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Fetch internal marks from old API for sessional semesters
async function fetchInternalMarksOldAPI(regdno: string, semester: number): Promise<{ map: Map<string, { grade: string; marks: string }>; rawResponse?: string; itemCount?: number }> {
  const internalMap = new Map<string, { grade: string; marks: string }>();
  let rawResponse = "";
  let itemCount = 0;

  try {
    // Use the "direct" endpoint variant that actually works
    const url = `https://gstudent.gitam.edu/Home/GetInternalmarksmasterdirect?semester=Semester%20${semester}&userid=${regdno}`;
    
    // NOTE: Old API doesn't require token headers - direct endpoints work without auth
    const response = await fetchWithTimeout(url, 5000);

    if (!response.ok) {
      console.error(`[Local Handler] fetchInternalMarksOldAPI failed for sem ${semester} with status ${response.status}`);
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
    console.error(`[Local Handler] Error in fetchInternalMarksOldAPI for sem ${semester}:`, error);
    return { map: internalMap, rawResponse: `Error: ${error instanceof Error ? error.message : "unknown"}`, itemCount };
  }
}

export async function getResultsData(regdno: string): Promise<ResultsResponse> {
  try {
    // Determine sessinoal start semester based on batch year
    const sessionalStartSem = getSessionalStartSemester(regdno);
    // Fetch semester 1-4 marks
    const sem1_4Url = `https://glearn.gitam.edu/Student/getsemmarksdata?regdno=${regdno}`;
    const sem1_4Response = await fetchWithTimeout(sem1_4Url, 5000);
    const sem1_4Data = sem1_4Response.ok ? await sem1_4Response.json() : [];

    // Fetch semester 5+ (assessment) data
    const sem5PlusUrl = `https://glearn.gitam.edu/Student/Student_assessement?regdno=${regdno}`;
    const sem5PlusResponse = await fetchWithTimeout(sem5PlusUrl, 5000);
    const sem5PlusData = sem5PlusResponse.ok ? await sem5PlusResponse.json() : [];

    // Fetch backlogs
    const backlogUrl = `https://glearn.gitam.edu/Student/getbacklogdata?regdno=${regdno}`;
    const backlogResponse = await fetchWithTimeout(backlogUrl, 5000);
    const backlogData = backlogResponse.ok ? await backlogResponse.json() : [];

    const results: ResultsResponse = {
      success: true,
      currentSemester: 4,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    };

    // Process semesters BEFORE sessional system
    if (Array.isArray(sem1_4Data)) {
      const semesterMap = new Map<number, any>();

      for (const item of sem1_4Data) {
        if (item.subjectname && item.subjectcode && item.grade) {
          const semester = parseInt(item.semester || "0", 10);
          // Only process semesters before sessional start
          if (semester < 1 || semester >= sessionalStartSem) continue;

          if (!semesterMap.has(semester)) {
            semesterMap.set(semester, { subjects: [], sgpa: item.sgpa, cgpa: item.cgpa, semCredits: item.semestercredits });
          }

          const semData = semesterMap.get(semester);
          semData.subjects.push({
            subject: item.subjectname,
            code: item.subjectcode,
            grade: item.grade,
            credits: item.subject_credits || "",
          });
        }
      }

      for (const [semester, semData] of semesterMap.entries()) {
        if (semData.subjects.length > 0) {
          results.semesters.push({
            semester,
            subjects: semData.subjects,
            performance: {
              semester: semester.toString(),
              sgpa: semData.sgpa || "",
              cgpa: semData.cgpa || "",
              credits: semData.semCredits || "",
            },
          });

          if (semData.cgpa) {
            results.latestCgpa = semData.cgpa;
            results.totalCredits = semData.semCredits;
          }
        }
      }
    }

    // Process semesters FROM sessional system
    if (Array.isArray(sem5PlusData)) {
      const semesterMap = new Map<number, any>();

      // First pass: group by semester and subject code
      for (const item of sem5PlusData) {
        if (item.subjectname && item.subjectcode) {
          const semester = parseInt(item.semester || "0", 10);
          // Only process semesters from sessional start onwards
          if (semester < sessionalStartSem) continue;

          if (!semesterMap.has(semester)) {
            semesterMap.set(semester, { 
              subjects: new Map(), 
              sgpa: item.sgpa, 
              cgpa: item.cgpa, 
              semCredits: item.sem_credits 
            });
          }

          const semData = semesterMap.get(semester);
          const subjectCode = item.subjectcode;

          // If subject doesn't exist, create it
          if (!semData.subjects.has(subjectCode)) {
            semData.subjects.set(subjectCode, {
              subject: item.subjectname,
              code: item.subjectcode,
              grade: item.grade || "",
              credits: item.subject_credits || "",
              internal: item.internal_grade || "",
              internalMarks: item.internal_marks || "",
              s1Marks: "",
              s1Grade: "",
              s2Marks: "",
              s2Grade: "",
            });
          }

          const subject = semData.subjects.get(subjectCode);

          // Merge S1/S2 data based on assestype field
          if (item.assestype === "S1" || (item.assesmenttype === "S1")) {
            subject.s1Marks = item.marks || "";
            subject.s1Grade = item.grade || "";
          } else if (item.assestype === "S2" || (item.assesmenttype === "S2")) {
            subject.s2Marks = item.marks || "";
            subject.s2Grade = item.grade || "";
          }
        }
      }

      // Convert to final format - put in sem5Plus instead of semesters
      for (const [semester, semData] of semesterMap.entries()) {
        if (semData.subjects.size > 0) {
          // Fetch internal marks from old API for this semester
          const internalResult = await fetchInternalMarksOldAPI(regdno, semester);
          const internalMarksMap = internalResult.map;
          
          const sesionalSubjects = Array.from(semData.subjects.values()) as SessionalSubject[];
          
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
            semester,
            internal: internalMarks,
            external: externalMarks,
            performance: {
              semester: semester.toString(),
              sgpa: semData.sgpa || "",
              cgpa: semData.cgpa || "",
              credits: semData.semCredits || "",
            },
          });

          results.currentSemester = Math.max(results.currentSemester, semester);

          if (semData.cgpa) {
            results.latestCgpa = semData.cgpa;
            results.totalCredits = semData.semCredits;
          }
        }
      }
    }

    return results;
  } catch (error) {
    console.error("[Local Results Handler] Error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      currentSemester: 0,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    };
  }
}
