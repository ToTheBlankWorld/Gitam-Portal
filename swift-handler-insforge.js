// InsForge edge function - Converted from Supabase
// Fetches academic results from GITAM APIs
// @ts-nocheck

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FETCH_TIMEOUT = 8000;

async function fetchWithTimeout(url, options = {}, timeout = FETCH_TIMEOUT) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

function getYearFromRegNo(regNo) {
  if (regNo.startsWith("VU22")) return 2022;
  const match = regNo.match(/^(\d{4})/);
  return match ? parseInt(match[1]) : 2023;
}

function getSessionalStartSemester(regNo) {
  const year = getYearFromRegNo(regNo);
  if (year >= 2025) return 1;
  if (year >= 2024) return 3;
  return 5;
}

async function fetchSemesterMarks(regdno, sessionalStartSem) {
  const semesterMap = new Map();

  try {
    const url = `https://glearn.gitam.edu/Student/getsemmarksdata?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchSemesterMarks failed with status ${response.status}`);
      return semesterMap;
    }
    const data = await response.json();

    if (!Array.isArray(data)) return semesterMap;

    const semesterGrouped = new Map();

    for (const item of data) {
      if (item.subjectname && item.subjectcode && item.grade) {
        const semester = parseInt(item.semester || "0", 10);
        if (semester === 0 || semester >= sessionalStartSem) continue;

        if (!semesterGrouped.has(semester)) {
          semesterGrouped.set(semester, { subjects: [] });
        }

        const semData = semesterGrouped.get(semester);
        semData.subjects.push({
          subject: item.subjectname,
          code: item.subjectcode,
          grade: item.grade,
          credits: item.subject_credits || "",
        });

        // Capture real SGPA from API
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

    for (const [semester, semData] of semesterGrouped.entries()) {
      if (semData.subjects.length > 0) {
        const performance = {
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

async function fetchInternalMarksOldAPI(regdno, semester) {
  const internalMap = new Map();
  let rawResponse = "";
  let itemCount = 0;

  try {
    const url = `https://gstudent.gitam.edu/Home/GetInternalmarksmasterdirect?semester=Semester%20${semester}&userid=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchInternalMarksOldAPI failed for sem ${semester} with status ${response.status}`);
      return { map: internalMap, rawResponse: `HTTP ${response.status}`, itemCount: 0 };
    }
    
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

// Fetch SGPA/CGPA/credits for sessional semesters from getsemmarksdata
// (Student_assessement returns sgpa: null, but getsemmarksdata has real values)
async function fetchSGPAData(regdno) {
  const sgpaMap = new Map();
  try {
    const url = `https://glearn.gitam.edu/Student/getsemmarksdata?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);
    if (!response.ok) return sgpaMap;
    const data = await response.json();
    if (!Array.isArray(data)) return sgpaMap;

    for (const item of data) {
      const semester = parseInt(item.semester || "0", 10);
      if (semester === 0) continue;
      if (!sgpaMap.has(semester) && item.sgpa) {
        sgpaMap.set(semester, {
          sgpa: item.sgpa.toString(),
          cgpa: item.cgpa ? item.cgpa.toString() : "",
          credits: item.semestercredits ? item.semestercredits.toString() : "",
        });
      }
    }
  } catch (error) {
    console.error("[Results] Error in fetchSGPAData:", error);
  }
  return sgpaMap;
}

async function fetchSem5Plus(regdno, sessionalStartSem) {
  const semesterMap = new Map();

  try {
    const url = `https://glearn.gitam.edu/Student/Student_assessement?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {}, 5000);

    if (!response.ok) {
      console.error(`[Results] fetchSem5Plus failed with status ${response.status}`);
      return semesterMap;
    }
    const data = await response.json();

    if (!Array.isArray(data)) return semesterMap;

    const semesterGrouped = new Map();

    for (const item of data) {
      if (item.subjectname && item.subjectcode) {
        const semester = parseInt(item.semester || "0", 10);
        if (semester < sessionalStartSem) continue;

        if (!semesterGrouped.has(semester)) {
          semesterGrouped.set(semester, { subjects: new Map() });
        }

        const semData = semesterGrouped.get(semester);
        const subjectCode = item.subjectcode;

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

        const subject = semData.subjects.get(subjectCode);

        // Merge S1/S2 data
        if (item.assestype === "S1" || item.assesmenttype === "S1") {
          subject.s1Marks = item.marks || "";
          subject.s1Grade = item.grade || "";
        } else if (item.assestype === "S2" || item.assesmenttype === "S2") {
          subject.s2Marks = item.marks || "";
          subject.s2Grade = item.grade || "";
        }

        // Capture real SGPA and CGPA from API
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

    for (const [semester, semData] of semesterGrouped.entries()) {
      if (semData.subjects.size > 0) {
        const subjects = Array.from(semData.subjects.values());
        const performance = {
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

async function fetchSupplyResults(userId) {
  for (let sem = 99; sem >= 89; sem--) {
    try {
      const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${sem}&userid=${userId}`;
      const response = await fetchWithTimeout(url, {}, 5000);

      if (!response.ok) continue;

      const data = await response.json();

      const subjects = [];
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

      let performance = null;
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
        return { 
          subjects, 
          performance: performance || {
            semester: sem.toString(),
            sgpa: "",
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

export default async function handler(req) {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const regdno = url.searchParams.get("regdno") || url.searchParams.get("userId");

    if (!regdno) {
      return new Response(
        JSON.stringify({ success: false, error: "regdno or userId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[swift-handler] Fetching for ${regdno}`);

    const results = {
      success: true,
      currentSemester: 4,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    };

    const sessionalStartSem = getSessionalStartSemester(regdno);

    const [semesterMarksMap, sem5PlusMap, supplyData, sgpaData] = await Promise.all([
      fetchSemesterMarks(regdno, sessionalStartSem),
      fetchSem5Plus(regdno, sessionalStartSem),
      fetchSupplyResults(regdno),
      fetchSGPAData(regdno),
    ]);
    
    results.supply = supplyData;

    const semKeys = Array.from(semesterMarksMap.keys());
    const sem5Keys = Array.from(sem5PlusMap.keys());
    results.currentSemester = Math.max(...semKeys, ...sem5Keys, 4);

    // Process semesters BEFORE sessional starts
    for (let sem = 1; sem < sessionalStartSem; sem++) {
      const semData = semesterMarksMap.get(sem);
      if (semData) {
        results.semesters.push(semData);
        if (semData.performance?.cgpa) {
          results.latestCgpa = semData.performance.cgpa;
          results.totalCredits = semData.performance.credits;
        }
      }
    }

    // Process semesters FROM sessional start onwards
    for (let sem = sessionalStartSem; sem <= results.currentSemester; sem++) {
      const semData = sem5PlusMap.get(sem);
      if (semData && semData.subjects.length > 0) {
        const internalResult = await fetchInternalMarksOldAPI(regdno, sem);
        const internalMarksMap = internalResult.map;
        
        const internalMarks = [];
        const externalMarks = [];
        
        for (const subject of semData.subjects) {
          const internalData = internalMarksMap.get(subject.code);
          
          internalMarks.push({
            subject: subject.subject,
            code: subject.code,
            credits: subject.credits || "",
            internalMarks: internalData?.marks || "",
            internalGrade: internalData?.grade || "",
          });
          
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
        
        // ✅ Use real SGPA from getsemmarksdata (Student_assessement returns sgpa: null)
        const sgpaInfo = sgpaData.get(sem);
        const performance = sgpaInfo
          ? { semester: sem.toString(), sgpa: sgpaInfo.sgpa, cgpa: sgpaInfo.cgpa, credits: sgpaInfo.credits }
          : semData.performance;

        results.sem5Plus.push({
          semester: sem,
          internal: internalMarks,
          external: externalMarks,
          performance,
        });

        if (performance?.cgpa) {
          results.latestCgpa = performance.cgpa;
          results.totalCredits = performance.credits;
        }
      }
    }

    return new Response(JSON.stringify(results), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error("[swift-handler] Error:", errorMsg);
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMsg || "Unknown error",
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
}
