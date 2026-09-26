/**
 * Supabase Mumbai edge function (glearn-proxy) - the ONLY gateway to glearn.
 * Falls back is NOT allowed; if unset the client fails closed.
 *
 * Invoke path: GLEARN_PROXY_URL?action=profile&regdno={regdno}&forceFunctionRegion=ap-south-1
 * Auth: publishable key (apikey) + short-lived HMAC pass-token (Authorization).
 *
 * Endpoints used:
 *   /Student/getstudentdetails?id={regdno}          - profile
 *   /student/gettuitionfee?regno={regdno}           - tuition fee payments
 *   /student/getotherfee?regno={regdno}             - other fee payments
 *   /student/getevaulfee?regno={regdno}             - evaluation fee payments
 *   /Student/getcoursedata?regdno={regdno}          - full course history
 *   /Student/GetCreditsDataSP?regdno={regdno}       - credits summary matrix
 *   /Student/Student_Smshistorydelts?regno=&semester= - parent SMS log
 *   /Student/getsemmarksdata?regdno={regdno}        - full grade sheet, all semesters
 *   /Student/Getinternalmarks?regdno={regdno}       - internal marks per course
 *   /Student/Student_assessement?regdno={regdno}    - sessional (S1/S2) marks
 *   /Student/getbacklogdata?regdno={regdno}         - failed / backlog courses
 */

// =============================================================================
// Configuration
// =============================================================================

// The edge function can take 15-40s to answer from its region when the
// edge-to-upstream path is degraded (large results payloads trickle), so the
// client timeout sits well above the proxy's own upstream timeout (28s TTFB).
// One retry rides out cold starts. Proxy-only: this client never contacts
// glearn directly, so upstream URLs stay off the web app entirely.
const FETCH_TIMEOUT = 45000;
const FETCH_RETRIES = 1;
// Upstream data changes per semester (results) or on payment (fees), never
// per minute - so cache for 10 minutes to avoid re-hammering the proxy while
// the edge-to-upstream path is degraded. Repeat views then serve instantly.
const CACHE_TTL = 600000; // 10 minutes

// Force GLearn traffic to execute in Mumbai (ap-south-1).
const GLEARN_REGION = "ap-south-1";

// =============================================================================
// Types
// =============================================================================

/** Raw row from /Student/getstudentdetails - only the fields we actually read. */
interface RawStudentDetails {
  id: string | null;
  name: string | null;
  emailid: string | null;
  mobile: string | null;
  parentmobile: string | null;
  parentemail: string | null;
  father_name: string | null;
  mother_name: string | null;
  dob: string | null;
  gender: string | null;
  aadharno: string | null;
  bloodgroup: string | null;
  address: string | null;
  semester: string | null;
  section: string | null;
  status: string | null;
  campus_name: string | null;
  campus_code: string | null;
  college_code: string | null;
  collegE_NAME: string | null;
  course_Code: string | null;
  course_desc: string | null;
  branch_name: string | null;
}

export interface GlearnProfile {
  regdno: string;
  name: string;
  email: string;
  mobile: string;
  parentMobile: string;
  parentEmail: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: string;
  aadhar: string;
  bloodGroup: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  semester: string;
  section: string;
  status: string;
  campus: string;
  campusCode: string;
  collegeCode: string;
  college: string;
  courseCode: string;
  /** All course descriptions returned for the student (a student can be in more than one program). */
  programs: string[];
  program: string;
  branch: string;
  photoUrl: string;
}

export interface GlearnFeeTransaction {
  transactionId: string;
  challanNo: string;
  date: string;
  amount: number;
  description: string;
}

export interface GlearnFees {
  tuition: GlearnFeeTransaction[];
  evaluation: GlearnFeeTransaction[];
  others: GlearnFeeTransaction[];
  /** glearn exposes no hostel-fee endpoint; kept for response-shape compatibility. */
  hostel: GlearnFeeTransaction[];
  totals: {
    tuition: number;
    evaluation: number;
    others: number;
    hostel: number;
    total: number;
  };
}

export interface GlearnCourse {
  courseCode: string;
  courseName: string;
  courseType: string;
  category: string;
  credits: number;
  semester: number;
  section: string;
  countsForCredit: boolean;
}

export interface GlearnCourseSemester {
  semester: number;
  /** glearn uses out-of-range codes (95, 97, 108, …) for exempted/re-registered courses. */
  isRegular: boolean;
  courses: GlearnCourse[];
  totalCredits: number;
}

/** One row of the credits matrix, e.g. "Credits acquired till date". */
export interface GlearnCreditRow {
  label: string;
  values: Record<string, number>;
  /** Per-column colour hint from the API ("red" | "green" | "none"). */
  colors: Record<string, string>;
  total: number;
  totalColor: string;
}

export interface GlearnCredits {
  columns: string[];
  rows: GlearnCreditRow[];
  student: {
    regdno: string;
    name: string;
    batch: string;
    semester: number | null;
    branchCode: string;
    deptCode: string;
  } | null;
}

export interface GlearnSMSMessage {
  date_and_time: string;
  sms_description: string;
  parent_mobile: string;
}

// =============================================================================
// Fetch helpers
// =============================================================================

type CacheEntry = { value: unknown; at: number };
const cache = new Map<string, CacheEntry>();

function cacheGet<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value as T;
  if (hit) cache.delete(key);
  return undefined;
}

function cacheSet(key: string, value: unknown): void {
  // Bound the map so a busy admin session cannot grow it without limit.
  if (cache.size > 500) cache.clear();
  cache.set(key, { value, at: Date.now() });
}

export function clearGlearnCache(regdno?: string): void {
  if (!regdno) {
    cache.clear();
    inflight.clear();
    return;
  }
  for (const key of Array.from(cache.keys())) {
    if (key.includes(regdno)) cache.delete(key);
  }
  for (const key of Array.from(inflight.keys())) {
    if (key.includes(regdno)) inflight.delete(key);
  }
}

/**
 * Supabase Mumbai edge function that owns the upstream URLs
 * (supabase/functions/glearn-proxy). glearn traffic is ONLY ever routed
 * through it; without it the client fails closed and returns null.
 */
const PROXY_URL = process.env.GLEARN_PROXY_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

/** glearn endpoint name -> the proxy action that fronts it. */
const PROXY_ACTIONS: Record<string, string> = {
  getstudentdetails: "profile",
  gettuitionfee: "fees.tuition",
  getotherfee: "fees.other",
  getevaulfee: "fees.evaluation",
  getcoursedata: "courses",
  getcreditsdatasp: "credits",
  getsemmarksdata: "results.semmarks",
  getinternalmarks: "results.internal",
  getbacklogdata: "results.backlogs",
  student_assessement: "results.assessment",
  student_smshistorydelts: "sms",
  getsecuritydetails: "security.details",
  getdisciplinary: "disciplinary.records",
};

/**
 * Rewrites a glearn path to a proxy call. Returns null when the proxy is not
 * configured or the endpoint has no action yet, so the caller can fail closed
 * instead of reaching glearn directly.
 */
function toProxyUrl(path: string): string | null {
  if (!PROXY_URL) {
    console.error("[glearn] GLEARN_PROXY_URL is unset; blocking direct glearn calls");
    return null;
  }
  if (!SUPABASE_PUBLISHABLE_KEY) {
    console.error("[glearn] SUPABASE_PUBLISHABLE_KEY is unset; cannot invoke glearn-proxy");
    return null;
  }

  const [route, query = ""] = path.split("?");
  const source = new URLSearchParams(query);
  const endpoint = route.split("/").pop()?.toLowerCase() ?? "";

  let action = PROXY_ACTIONS[endpoint];
  // Residence shares one endpoint and switches on ?type=: regdet = current,
  // reghisdet = allotment history.
  if (endpoint === "residencedet") {
    action = source.get("type") === "reghisdet" ? "residence.history" : "residence.current";
  }
  if (!action) {
    console.warn(`[glearn] no proxy action for endpoint "${endpoint}"`);
    return null;
  }

  // glearn spells the student number id/regno/regdno depending on the endpoint;
  // the proxy takes regdno for all of them.
  const params = new URLSearchParams({ action });
  const regdno = source.get("regdno") ?? source.get("regno") ?? source.get("id");
  if (regdno) params.set("regdno", regdno);
  const semester = source.get("semester");
  if (semester) params.set("semester", semester);
  const type = source.get("type");
  if (type) params.set("type", type);
  // Pin execution to Mumbai even if the gateway would route elsewhere.
  params.set("forceFunctionRegion", GLEARN_REGION);

  return `${PROXY_URL}?${params.toString()}`;
}

/**
 * In-flight request coalescing (singleflight): concurrent callers for the same
 * cache key share one proxy fetch instead of stampeding the edge function and
 * the upstream behind it. Without this, a results page + dashboard + re-login
 * can fire 20+ identical upstream hits at once and trip upstream throttling.
 */
const inflight = new Map<string, Promise<unknown>>();

/**
 * glearn answers unknown/unauthorised routes with the My-GITAM login page
 * (HTTP 200 + HTML), so a status check alone is not enough.
 */
async function glearnJson<T>(path: string, cacheKey: string): Promise<T | null> {
  const cached = cacheGet<T>(cacheKey);
  if (cached !== undefined) return cached;

  const pending = inflight.get(cacheKey);
  if (pending) return pending as Promise<T | null>;

  const task = fetchViaProxy<T>(path, cacheKey).finally(() => {
    if (inflight.get(cacheKey) === task) inflight.delete(cacheKey);
  });
  inflight.set(cacheKey, task);
  return task;
}

async function fetchViaProxy<T>(path: string, cacheKey: string): Promise<T | null> {
  const url = toProxyUrl(path);
  if (!url) return null;

  const regdnoMatch = /[?&](?:regdno|regno|id)=([A-Za-z0-9]+)/i.exec(path);
  const subject = regdnoMatch?.[1] || "anonymous";

  let token: string;
  try {
    const { mintGlearnPassToken } = await import("./glearn-token");
    token = mintGlearnPassToken(subject);
  } catch (error) {
    console.error("[glearn] failed to mint pass token:", error);
    return null;
  }

  for (let attempt = 0; attempt <= FETCH_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json, text/plain, */*",
          apikey: SUPABASE_PUBLISHABLE_KEY!,
          Authorization: `Bearer ${token}`,
          "x-region": GLEARN_REGION,
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        // Log the proxy's error body (upstream_error/login_redirect/
        // proxy_failure) so the server log shows WHY the proxy failed.
        const body = await response.text().catch(() => "");
        console.error(
          `[glearn] ${path} -> HTTP ${response.status} ${body.substring(0, 200)} (attempt ${attempt + 1})`
        );
        // Retry on gateway errors from the proxy; fail closed otherwise.
        if (attempt < FETCH_RETRIES && response.status >= 500) continue;
        return null;
      }

      const text = await response.text();
      const trimmed = text.trimStart();
      if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
        console.error(`[glearn] ${path} -> non-JSON response (login redirect?)`);
        return null;
      }

      const data = JSON.parse(text) as T;
      cacheSet(cacheKey, data);
      return data;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error(`[glearn] ${path} -> ${msg} (attempt ${attempt + 1})`);
      if (attempt >= FETCH_RETRIES) return null;
      // Brief backoff before retrying through the proxy.
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

const str = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());
const num = (v: unknown): number => {
  const n = parseFloat(str(v));
  return Number.isFinite(n) ? n : 0;
};

// =============================================================================
// Profile
// =============================================================================

/**
 * Points at our own route, not at doeresults directly. This value is sent to the
 * browser and used as an <img src>, so returning the upstream URL would put the
 * GITAM host in every visitor's network tab.
 */
export function getPhotoUrl(regdno: string): string {
  return `/api/student/photo?regdno=${encodeURIComponent(regdno)}`;
}

export async function getProfile(regdno: string): Promise<GlearnProfile | null> {
  const rows = await glearnJson<RawStudentDetails[]>(
    `/Student/getstudentdetails?id=${encodeURIComponent(regdno)}`,
    `profile:${regdno}`
  );

  if (!Array.isArray(rows) || rows.length === 0) return null;

  // The endpoint returns one row per enrolled program; the identity fields are
  // identical across rows, only course_desc differs.
  const base = rows.find((r) => str(r.name)) || rows[0];
  if (!str(base.name) && !str(base.id)) return null;

  const programs = Array.from(
    new Set(rows.map((r) => str(r.course_desc)).filter(Boolean))
  );

  // address is "line::city::state::pincode"
  const parts = str(base.address).split("::").map((p) => p.trim());

  return {
    regdno: str(base.id) || regdno,
    name: str(base.name),
    email: str(base.emailid),
    mobile: str(base.mobile),
    parentMobile: str(base.parentmobile),
    parentEmail: str(base.parentemail),
    fatherName: str(base.father_name),
    motherName: str(base.mother_name),
    dob: str(base.dob),
    gender: str(base.gender),
    aadhar: str(base.aadharno),
    bloodGroup: str(base.bloodgroup),
    address: parts[0] || "",
    city: parts[1] || "",
    state: parts[2] || "",
    pincode: parts[3] || "",
    semester: str(base.semester),
    section: str(base.section),
    status: str(base.status),
    campus: str(base.campus_name),
    campusCode: str(base.campus_code),
    collegeCode: str(base.college_code),
    college: str(base.collegE_NAME),
    courseCode: str(base.course_Code),
    programs,
    program: programs[0] || "",
    branch: str(base.branch_name),
    photoUrl: getPhotoUrl(str(base.id) || regdno),
  };
}

/** Current semester as a number, or null when glearn does not report one. */
export async function getCurrentSemester(regdno: string): Promise<number | null> {
  const profile = await getProfile(regdno);
  const sem = parseInt(profile?.semester || "", 10);
  return Number.isFinite(sem) && sem > 0 ? sem : null;
}

// =============================================================================
// Fees
// =============================================================================

interface RawFeeRow {
  date: string | null;
  challan_no: string | null;
  total_fee: string | null;
  txn_id: string | null;
  description: string | null;
}

function mapFeeRows(rows: RawFeeRow[] | null, fallbackDescription: string): GlearnFeeTransaction[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => str(r.challan_no) || str(r.txn_id) || str(r.total_fee))
    .map((r) => ({
      transactionId: str(r.txn_id) || str(r.challan_no),
      challanNo: str(r.challan_no),
      date: str(r.date),
      amount: num(r.total_fee),
      description: str(r.description) || fallbackDescription,
    }));
}

export async function getFees(regdno: string): Promise<GlearnFees> {
  const id = encodeURIComponent(regdno);

  const [tuitionRaw, otherRaw, evalRaw] = await Promise.all([
    glearnJson<RawFeeRow[]>(`/student/gettuitionfee?regno=${id}`, `fee:tuition:${regdno}`),
    glearnJson<RawFeeRow[]>(`/student/getotherfee?regno=${id}`, `fee:other:${regdno}`),
    glearnJson<RawFeeRow[]>(`/student/getevaulfee?regno=${id}`, `fee:eval:${regdno}`),
  ]);

  const tuition = mapFeeRows(tuitionRaw, "Tuition Fee");
  const others = mapFeeRows(otherRaw, "Other Fee");
  const evaluation = mapFeeRows(evalRaw, "Evaluation Fee");

  const sum = (txns: GlearnFeeTransaction[]) => txns.reduce((acc, t) => acc + t.amount, 0);
  const totals = {
    tuition: sum(tuition),
    evaluation: sum(evaluation),
    others: sum(others),
    hostel: 0,
    total: 0,
  };
  totals.total = totals.tuition + totals.evaluation + totals.others;

  return { tuition, evaluation, others, hostel: [], totals };
}

// =============================================================================
// Courses
// =============================================================================

interface RawCourseRow {
  subjectcode: string | null;
  subjectname: string | null;
  semester: string | null;
  section: string | null;
  type: string | null;
  sem_credits: string | null;
  cbcs_category: string | null;
  course_flag: string | null;
}

export async function getCourses(regdno: string): Promise<GlearnCourseSemester[]> {
  const rows = await glearnJson<RawCourseRow[]>(
    `/Student/getcoursedata?regdno=${encodeURIComponent(regdno)}`,
    `courses:${regdno}`
  );

  if (!Array.isArray(rows)) return [];

  const bySemester = new Map<number, GlearnCourse[]>();

  for (const row of rows) {
    const code = str(row.subjectcode);
    if (!code) continue;

    const semester = parseInt(str(row.semester), 10) || 0;
    const course: GlearnCourse = {
      courseCode: code,
      courseName: str(row.subjectname),
      courseType: str(row.type),
      category: str(row.cbcs_category),
      credits: num(row.sem_credits),
      semester,
      section: str(row.section),
      countsForCredit: str(row.course_flag).toLowerCase().includes("will be counted"),
    };

    const list = bySemester.get(semester) || [];
    // The endpoint can repeat a course across sections; keep one row per code.
    if (!list.some((c) => c.courseCode === code)) list.push(course);
    bySemester.set(semester, list);
  }

  const isRegular = (semester: number) => semester >= 1 && semester <= 12;

  return Array.from(bySemester.entries())
    .sort(([a], [b]) => {
      // Regular semesters first in order, then the out-of-range buckets.
      if (isRegular(a) !== isRegular(b)) return isRegular(a) ? -1 : 1;
      return a - b;
    })
    .map(([semester, courses]) => ({
      semester,
      isRegular: isRegular(semester),
      courses,
      totalCredits: courses.reduce((sum, c) => sum + c.credits, 0),
    }));
}

// =============================================================================
// Credits
// =============================================================================

interface RawCreditsPayload {
  studentDetails?: Array<Record<string, unknown>>;
  creditsMain?: Array<Record<string, unknown>>;
  colorCoding?: Array<Record<string, unknown>>;
  failedCourseColors?: Array<Record<string, unknown>>;
}

const CREDIT_LABEL_KEY = "Display type";

export async function getCredits(regdno: string): Promise<GlearnCredits | null> {
  const payload = await glearnJson<RawCreditsPayload | RawCreditsPayload[]>(
    `/Student/GetCreditsDataSP?regdno=${encodeURIComponent(regdno)}`,
    `credits:${regdno}`
  );

  const data = Array.isArray(payload) ? payload[0] : payload;
  const main = data?.creditsMain;
  if (!data || !Array.isArray(main) || main.length === 0) return null;

  // Column order comes from the API row itself so new baskets show up for free.
  const columns = Object.keys(main[0]).filter((k) => k !== CREDIT_LABEL_KEY && k !== "TOTAL");

  // Colour hints arrive in separate arrays keyed by the same label.
  const colorByLabel = new Map<string, Record<string, unknown>>();
  for (const src of [data.colorCoding, data.failedCourseColors]) {
    if (!Array.isArray(src)) continue;
    for (const row of src) colorByLabel.set(str(row[CREDIT_LABEL_KEY]), row);
  }

  const rows: GlearnCreditRow[] = main.map((row) => {
    const label = str(row[CREDIT_LABEL_KEY]);
    const colorRow = colorByLabel.get(label) || {};
    const values: Record<string, number> = {};
    const colors: Record<string, string> = {};

    for (const col of columns) {
      values[col] = num(row[col]);
      const color = str(colorRow[col]);
      colors[col] = color && color !== "none" ? color : "";
    }

    const totalColor = str(colorRow["TOTAL"]);
    return {
      label,
      values,
      colors,
      total: num(row["TOTAL"]),
      totalColor: totalColor && totalColor !== "none" ? totalColor : "",
    };
  });

  const detail = Array.isArray(data.studentDetails) ? data.studentDetails[0] : undefined;
  const semester = detail ? parseInt(str(detail["SEMESTER"]), 10) : NaN;

  return {
    columns,
    rows,
    student: detail
      ? {
          regdno: str(detail["REGDNO"]),
          name: str(detail["NAME"]),
          batch: str(detail["BATCH"]),
          semester: Number.isFinite(semester) ? semester : null,
          branchCode: str(detail["BRANCH_CODE"]),
          deptCode: str(detail["DEPT_CODE"]),
        }
      : null,
  };
}

// =============================================================================
// Results
// =============================================================================

/**
 * GITAM 10-point scale. `S` marks a satisfactory pass on a non-graded course,
 * so it carries credits but no grade points; `I` is an incomplete sessional.
 */
const GRADE_POINTS: Record<string, number> = {
  O: 10,
  "A+": 9,
  A: 8,
  "B+": 7,
  B: 6,
  C: 5,
  P: 4,
  F: 0,
};

export const GRADE_ORDER = ["O", "A+", "A", "B+", "B", "C", "P", "S", "F"];

export function gradePoints(grade: string): number | null {
  const g = grade.toUpperCase().trim();
  return g in GRADE_POINTS ? GRADE_POINTS[g] : null;
}

export function isPassingGrade(grade: string): boolean {
  const g = grade.toUpperCase().trim();
  return g !== "" && g !== "F" && g !== "AB" && g !== "I";
}

export interface Sessional {
  /** "S1" | "S2" */
  type: string;
  label: string;
  marks: string;
  grade: string;
  gradePoints: number | null;
  month: string;
}

export interface ResultSubject {
  code: string;
  name: string;
  grade: string;
  gradePoints: number | null;
  credits: number;
  category: string;
  subjectType: string;
  /** "R" = regular, "RV" = revaluation. */
  resultType: string;
  revalued: boolean;
  passed: boolean;
  /** Internal assessment mark - numeric for labs, a letter grade for theory courses. */
  internal: string;
  sessionals: Sessional[];
}

export interface ResultSemester {
  semester: number;
  sgpa: string;
  cgpa: string;
  credits: string;
  month: string;
  year: string;
  subjects: ResultSubject[];
}

export interface BacklogSubject {
  code: string;
  name: string;
  semester: number;
  grade: string;
  credits: number;
  category: string;
  month: string;
  year: string;
}

export interface GlearnResults {
  semesters: ResultSemester[];
  backlogs: BacklogSubject[];
  latestCgpa: string | null;
  /** Cumulative credits as reported by glearn. */
  totalCredits: string | null;
  currentSemester: number;
  gradeDistribution: Array<{ grade: string; count: number }>;
  /** Newest semester that actually has a graded SGPA (the running semester
   * has none yet), or null when no semester was ever graded. */
  latestSgpa: string | null;
  latestSgpaSemester: number | null;
}

interface RawMarkRow {
  subjectcode: string | null;
  subjectname: string | null;
  semester: string | null;
  grade: string | null;
  sgpa: string | null;
  cgpa: string | null;
  semestercredits: string | null;
  cumulativecredits: string | null;
  subject_credits: string | null;
  subject_type: string | null;
  cbcs_category: string | null;
  type: string | null;
  month: string | null;
  year: string | null;
}

interface RawInternalRow {
  course_Code: string | null;
  name: string | null;
  semester: string | null;
  marks: string | null;
}

interface RawAssessRow {
  subjectcode: string | null;
  subjectname: string | null;
  semester: string | null;
  marks: string | null;
  grade: string | null;
  grade_points: string | null;
  assesmenttype: string | null;
  assestype: string | null;
  month: string | null;
  year: string | null;
  subject_credits: string | null;
  subject_category: string | null;
}

export async function getResults(regdno: string): Promise<GlearnResults> {
  const id = encodeURIComponent(regdno);

  const [markRows, internalRows, assessRows, backlogRows] = await Promise.all([
    glearnJson<RawMarkRow[]>(`/Student/getsemmarksdata?regdno=${id}`, `marks:${regdno}`),
    glearnJson<RawInternalRow[]>(`/Student/Getinternalmarks?regdno=${id}`, `internal:${regdno}`),
    glearnJson<RawAssessRow[]>(`/Student/Student_assessement?regdno=${id}`, `assess:${regdno}`),
    glearnJson<RawMarkRow[]>(`/Student/getbacklogdata?regdno=${id}`, `backlog:${regdno}`),
  ]);

  // Internal marks and sessionals are keyed by semester + course code.
  const key = (semester: unknown, code: unknown) =>
    `${str(semester)}|${str(code).toUpperCase()}`;

  const internalByKey = new Map<string, string>();
  if (Array.isArray(internalRows)) {
    for (const row of internalRows) {
      const mark = str(row.marks);
      if (mark) internalByKey.set(key(row.semester, row.course_Code), mark);
    }
  }

  const sessionalsByKey = new Map<string, Sessional[]>();
  // Subject metadata for rows that have sessional/internal marks but no
  // grade-sheet row yet (the current semester, mid-exam). Held separately so
  // subjects can be materialized below without touching the grade sheet merge.
  const assessMeta = new Map<string, { name: string; credits: number; category: string }>();
  if (Array.isArray(assessRows)) {
    for (const row of assessRows) {
      const k = key(row.semester, row.subjectcode);
      const list = sessionalsByKey.get(k) || [];
      list.push({
        type: str(row.assesmenttype),
        label: str(row.assestype) || str(row.assesmenttype),
        marks: str(row.marks),
        grade: str(row.grade),
        gradePoints: str(row.grade_points) ? num(row.grade_points) : null,
        month: str(row.month),
      });
      sessionalsByKey.set(k, list);

      const existing = assessMeta.get(k);
      assessMeta.set(k, {
        name: str(row.subjectname) || existing?.name || "",
        credits: num(row.subject_credits) || existing?.credits || 0,
        category: str(row.subject_category) || existing?.category || "",
      });
    }
    for (const list of sessionalsByKey.values()) {
      list.sort((a, b) => a.type.localeCompare(b.type));
    }
  }

  const bySemester = new Map<number, ResultSemester>();

  if (Array.isArray(markRows)) {
    for (const row of markRows) {
      const code = str(row.subjectcode);
      const semester = parseInt(str(row.semester), 10);
      if (!code || !Number.isFinite(semester) || semester < 1) continue;

      let sem = bySemester.get(semester);
      if (!sem) {
        sem = {
          semester,
          sgpa: str(row.sgpa),
          cgpa: str(row.cgpa),
          credits: str(row.semestercredits),
          month: str(row.month),
          year: str(row.year),
          subjects: [],
        };
        bySemester.set(semester, sem);
      }

      const grade = str(row.grade).toUpperCase();
      const resultType = str(row.type).toUpperCase();
      const k = key(row.semester, code);

      const subject: ResultSubject = {
        code,
        name: str(row.subjectname),
        grade,
        gradePoints: gradePoints(grade),
        credits: num(row.subject_credits),
        category: str(row.cbcs_category),
        subjectType: str(row.subject_type),
        resultType,
        revalued: resultType === "RV",
        passed: isPassingGrade(grade),
        internal: internalByKey.get(k) || "",
        sessionals: sessionalsByKey.get(k) || [],
      };

      // A revaluation row supersedes the original attempt for the same course.
      const existing = sem.subjects.findIndex((s) => s.code === code);
      if (existing === -1) {
        sem.subjects.push(subject);
      } else if (subject.revalued) {
        sem.subjects[existing] = { ...subject, revalued: true };
      }
    }
  }

  // Subjects that only carry sessional/internal marks (no grade-sheet row yet -
  // e.g. the current semester after its S1/S2 sessionals) are materialized so
  // the marksheet still shows them instead of dropping the whole semester.
  const materializeAssessedKey = (row: RawAssessRow) => {
    const code = str(row.subjectcode).toUpperCase();
    const semNum = parseInt(str(row.semester), 10);
    if (!code || !Number.isFinite(semNum) || semNum < 1 || semNum > 12) return;

    let sem = bySemester.get(semNum);
    if (!sem) {
      sem = {
        semester: semNum,
        sgpa: "",
        cgpa: "",
        credits: "",
        month: str(row.month),
        year: str(row.year),
        subjects: [],
      };
      bySemester.set(semNum, sem);
    }

    if (sem.subjects.some((s) => s.code === code)) return;

    const meta =
      assessMeta.get(key(row.semester, row.subjectcode)) ?? { name: "", credits: 0, category: "" };
    sem.subjects.push({
      code,
      name: meta.name,
      grade: "",
      gradePoints: null,
      credits: meta.credits,
      category: meta.category,
      subjectType: "",
      resultType: "",
      revalued: false,
      passed: false,
      internal: internalByKey.get(key(row.semester, row.subjectcode)) || "",
      sessionals: sessionalsByKey.get(key(row.semester, row.subjectcode)) || [],
    });
  };

  if (Array.isArray(assessRows)) {
    for (const row of assessRows) materializeAssessedKey(row);
  }

  const semesters = Array.from(bySemester.values()).sort((a, b) => a.semester - b.semester);
  for (const sem of semesters) {
    sem.subjects.sort((a, b) => a.code.localeCompare(b.code));
  }

  const backlogs: BacklogSubject[] = Array.isArray(backlogRows)
    ? backlogRows
        .filter((row) => str(row.subjectcode))
        .map((row) => ({
          code: str(row.subjectcode),
          name: str(row.subjectname),
          semester: parseInt(str(row.semester), 10) || 0,
          grade: str(row.grade).toUpperCase(),
          credits: num(row.subject_credits),
          category: str(row.cbcs_category),
          month: str(row.month),
          year: str(row.year),
        }))
    : [];

  // Grade mix across every graded subject on record.
  const counts = new Map<string, number>();
  for (const sem of semesters) {
    for (const subject of sem.subjects) {
      if (!subject.grade) continue;
      counts.set(subject.grade, (counts.get(subject.grade) || 0) + 1);
    }
  }
  const gradeDistribution = GRADE_ORDER.filter((g) => counts.has(g)).map((grade) => ({
    grade,
    count: counts.get(grade)!,
  }));

  // Highest semester that actually has grades published. Sessional-only
  // entries (marks not on the grade sheet yet) stay last in the list for the
  // marksheet UI, but must not stand in as the CGPA / latest-graded semester.
  const latest =
    [...semesters]
      .reverse()
      .find((s) => str(s.sgpa) || s.subjects.some((subject) => subject.grade)) ??
    semesters[semesters.length - 1];

  // Newest semester with a real SGPA, walking back past the running semester
  // (which carries no SGPA until results publish). Same validity rule as the
  // results card's chart (finite, > 0) so the tile and chart never disagree;
  // null/undefined/""/"--"/missing all fail the parse and are skipped.
  const latestSgpaEntry = pickLatestSgpa(semesters);

  return {
    semesters,
    backlogs,
    latestCgpa: latest?.cgpa || null,
    totalCredits: str(
      Array.isArray(markRows) ? markRows[markRows.length - 1]?.cumulativecredits : ""
    ) || null,
    currentSemester: latest?.semester ?? 0,
    gradeDistribution,
    latestSgpa: latestSgpaEntry?.sgpa ?? null,
    latestSgpaSemester: latestSgpaEntry?.semester ?? null,
  };
}

/**
 * Newest semester whose SGPA is a real graded value, or null. A semester still
 * in progress reports no SGPA ("" from glearn), so the caller falls back to the
 * most recent PREVIOUS semester that was actually graded. Deliberately pure and
 * exported: the dashboard tile consumes it server-side and the unit-style
 * checks in scripts/ exercise it directly.
 */
export function pickLatestSgpa(
  semesters: Array<{ semester: number; sgpa: string }>
): { sgpa: string; semester: number } | null {
  for (const sem of [...semesters].sort((a, b) => b.semester - a.semester)) {
    const n = parseFloat(str(sem.sgpa));
    if (Number.isFinite(n) && n > 0) {
      return { sgpa: str(sem.sgpa), semester: sem.semester };
    }
  }
  return null;
}

// =============================================================================
// SMS history
// =============================================================================

interface RawSMSRow {
  date_and_time: string | null;
  smS_description: string | null;
  smS_DESCRIPTION?: string | null;
  parentmobile: string | null;
}

export async function getSMSHistory(regdno: string, semester: number): Promise<GlearnSMSMessage[]> {
  const rows = await glearnJson<RawSMSRow[]>(
    `/Student/Student_Smshistorydelts?regno=${encodeURIComponent(regdno)}&semester=${semester}`,
    `sms:${regdno}:${semester}`
  );

  if (!Array.isArray(rows)) return [];

  return rows
    .map((r) => ({
      date_and_time: str(r.date_and_time),
      sms_description: str(r.smS_description ?? r.smS_DESCRIPTION),
      parent_mobile: str(r.parentmobile),
    }))
    .filter((m) => m.sms_description)
    .sort((a, b) => {
      const ta = Date.parse(a.date_and_time.replace(/\s+/g, " "));
      const tb = Date.parse(b.date_and_time.replace(/\s+/g, " "));
      if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
      return tb - ta;
    });
}

// =============================================================================
// Security details (gate / hostel entry-exit)
// =============================================================================

export interface GlearnSecurityEntry {
  date: string;
  checkIn: string;
  checkOut: string;
  /** Non-empty when this row reports a day the student did not leave the hostel. */
  nightStay: boolean;
  hasCheckIn: boolean;
  hasCheckOut: boolean;
}

export interface GlearnSecurity {
  entries: GlearnSecurityEntry[];
  currentMonth: string;
  currentMonthCount: number;
  lastEntryDate: string | null;
}

interface RawSecurityRow {
  date: string | null;
  check_in: string | null;
  check_out: string | null;
}

/**
 * Hostel gate log from /student/getsecuritydetails. One row per day the student
 * was on campus, earlier dates first. A row can carry just an in or just an out
 * (late-night returns get logged the same day); if both are missing the row is
 * noise - glearn pads some payloads with an unused "date" cell.
 */
export async function getSecurityDetails(regdno: string): Promise<GlearnSecurity> {
  const rows = await glearnJson<RawSecurityRow[]>(
    `/student/getsecuritydetails?regno=${encodeURIComponent(regdno)}`,
    `security:${regdno}`
  );

  const entries: GlearnSecurityEntry[] = (Array.isArray(rows) ? rows : [])
    .map((r) => {
      const date = str(r.date);
      const checkIn = str(r.check_in);
      const checkOut = str(r.check_out);
      if (!date || (!checkIn && !checkOut)) return null;
      return {
        date,
        checkIn,
        checkOut,
        nightStay: Boolean(checkIn && !checkOut),
        hasCheckIn: Boolean(checkIn),
        hasCheckOut: Boolean(checkOut),
      };
    })
    .filter((e): e is GlearnSecurityEntry => e !== null)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const now = new Date();
  const currentMonth = now.toLocaleString("en-US", { month: "long", year: "numeric" });
  const currentMonthCount = entries.filter(
    (e) => now.toLocaleString("en-US", { month: "short", year: "numeric" }) ===
      formatEntryMonth(e.date)
  ).length;

  return {
    entries,
    currentMonth,
    currentMonthCount,
    lastEntryDate: entries.length ? entries[entries.length - 1].date : null,
  };
}

const formatEntryMonth = (date: string): string => {
  const d = new Date(date.replace(/\s+/g, " "));
  return isNaN(d.getTime()) ? "" : d.toLocaleString("en-US", { month: "short", year: "numeric" });
};

// =============================================================================
// Disciplinary records
// =============================================================================

/** glearn serves the remarks as an HTML fragment; strip it to plain text. */
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface GlearnDisciplinaryCase {
  id: string;
  regdno: string;
  loggedAt: string;
  remarks: string;
  reportedBy: string;
}

export interface GlearnDisciplinary {
  cases: GlearnDisciplinaryCase[];
}

interface RawDisciplinaryRow {
  id: string | null;
  regdno: string | null;
  time: string | null;
  remarks: string | null;
  user_name: string | null;
}

/**
 * Case log from /Student/GetDisciplinary - one row per incident. The remarks
 * are an HTML paragraph describing what happened; the free-text fields other
 * portals expose (incident date, offence, punishment) are not part of this row.
 */
export async function getDisciplinary(regdno: string): Promise<GlearnDisciplinary> {
  const rows = await glearnJson<RawDisciplinaryRow[]>(
    `/Student/GetDisciplinary?regdno=${encodeURIComponent(regdno)}`,
    `disciplinary:${regdno}`
  );

  const cases = (Array.isArray(rows) ? rows : [])
    .map((r) => {
      const remarks = stripHtml(str(r.remarks));
      if (!remarks && !str(r.id)) return null;
      return {
        id: str(r.id),
        regdno: str(r.regdno) || regdno,
        loggedAt: str(r.time),
        remarks,
        reportedBy: str(r.user_name),
      };
    })
    .filter((c): c is GlearnDisciplinaryCase => c !== null)
    .sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt));

  return { cases };
}

// =============================================================================
// Residence (hostel) details
// =============================================================================

/**
 * One residence record. `build_room` is the hostel / block name, `buildingname`
 * the room number, `status` the floor or hall, and `date` (history rows only)
 * the allotment date.
 */
export interface GlearnResidence {
  hostler: boolean;
  hostel: string;
  room: string;
  flooredBlock: string;
  allocatedOn: string | null;
  regdno: string;
}

interface RawResidenceRow {
  regdno: string | null;
  build_room: string | null;
  buildingname: string | null;
  status: string | null;
  date: string | null;
}

/**
 * /Student/residencedet returns a single row per type. type=regdet is the
 * current allotment; type=reghisdet is the same record with an allocation date.
 */
export async function getResidence(regdno: string): Promise<GlearnResidence> {
  const id = encodeURIComponent(regdno);

  const [current, history] = await Promise.all([
    glearnJson<RawResidenceRow[]>(
      `/Student/residencedet?regno=${id}&type=regdet`,
      `residence:current:${regdno}`
    ),
    glearnJson<RawResidenceRow[]>(
      `/Student/residencedet?regno=${id}&type=reghisdet`,
      `residence:history:${regdno}`
    ),
  ]);

  const currentRow = (Array.isArray(current) ? current : [])[0] || null;
  const historyRow = (Array.isArray(history) ? history : [])[0] || null;

  const hostel = str(currentRow?.build_room ?? historyRow?.build_room);
  const room = str(currentRow?.buildingname ?? historyRow?.buildingname);
  const flooredBlock = str(currentRow?.status ?? historyRow?.status);
  const allocatedOn = str(historyRow?.date);

  return {
    hostler: Boolean(hostel || room),
    hostel,
    room,
    flooredBlock,
    allocatedOn: allocatedOn || null,
    regdno: str(currentRow?.regdno ?? historyRow?.regdno) || regdno,
  };
}
