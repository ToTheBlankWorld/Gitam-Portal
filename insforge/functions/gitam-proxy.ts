/**
 * gitam-proxy - InsForge edge function.
 *
 * Owns every upstream GITAM URL so they live off the web app entirely. Callers
 * name an action ("profile", "results.semmarks", ...) and pass a registration
 * number; the upstream path is built here and never leaves this file.
 *
 * Deliberately a thin proxy: it fetches and relays raw upstream JSON, and all
 * shaping (grade merging, semester grouping, fee bucketing) stays in
 * src/lib/gitam/glearn.ts. Porting that logic here too would mean maintaining
 * the same 700 lines in two runtimes.
 *
 * Invoke:  GET /functions/gitam-proxy?action=profile&regdno=2023001127
 *          GET /functions/gitam-proxy?action=sms&regdno=...&semester=7
 */

const GLEARN_BASE = "https://glearn.gitam.edu";
const PHOTO_BASE = "https://doeresults.gitam.edu/photo/img.aspx";
const STAFF_PHOTO_BASE = "https://gstaff.gitam.edu/img1.aspx";
const FETCH_TIMEOUT = 15000;

/**
 * Allow-list. Without this the function is an open proxy that anyone who finds
 * the URL can point at any host.
 */
const ACTIONS: Record<string, (p: URLSearchParams) => string> = {
  profile: (p) => `${GLEARN_BASE}/Student/getstudentdetails?id=${id(p, "regdno")}`,

  "fees.tuition": (p) => `${GLEARN_BASE}/student/gettuitionfee?regno=${id(p, "regdno")}`,
  "fees.other": (p) => `${GLEARN_BASE}/student/getotherfee?regno=${id(p, "regdno")}`,
  "fees.evaluation": (p) => `${GLEARN_BASE}/student/getevaulfee?regno=${id(p, "regdno")}`,

  courses: (p) => `${GLEARN_BASE}/Student/getcoursedata?regdno=${id(p, "regdno")}`,
  credits: (p) => `${GLEARN_BASE}/Student/GetCreditsDataSP?regdno=${id(p, "regdno")}`,

  "results.semmarks": (p) => `${GLEARN_BASE}/Student/getsemmarksdata?regdno=${id(p, "regdno")}`,
  "results.internal": (p) => `${GLEARN_BASE}/Student/Getinternalmarks?regdno=${id(p, "regdno")}`,
  "results.backlogs": (p) => `${GLEARN_BASE}/Student/getbacklogdata?regdno=${id(p, "regdno")}`,
  "results.assessment": (p) => `${GLEARN_BASE}/Student/Student_assessement?regdno=${id(p, "regdno")}`,

  sms: (p) =>
    `${GLEARN_BASE}/Student/Student_Smshistorydelts?regno=${id(p, "regdno")}&semester=${num(
      p,
      "semester"
    )}`,

  // Security gate / hostel entry-exit log. Note: glearn spells this endpoint
  // with a lowercase "student" and a "regno" query param - unlike most others.
  "security.details": (p) =>
    `${GLEARN_BASE}/student/getsecuritydetails?regno=${id(p, "regdno")}`,

  // Disciplinary / misconduct case log.
  "disciplinary.records": (p) =>
    `${GLEARN_BASE}/Student/GetDisciplinary?regdno=${id(p, "regdno")}`,

  // Residence (hostel) details and history. type=regdet is the current room,
  // type=reghisdet the allotment history.
  "residence.current": (p) =>
    `${GLEARN_BASE}/Student/residencedet?regno=${id(p, "regdno")}&type=regdet`,
  "residence.history": (p) =>
    `${GLEARN_BASE}/Student/residencedet?regno=${id(p, "regdno")}&type=reghisdet`,
};

/** Binary actions relay bytes rather than JSON. */
const PHOTO_ACTIONS: Record<string, (p: URLSearchParams) => string> = {
  "photo.student": (p) => `${PHOTO_BASE}?id=${id(p, "regdno")}`,
  "photo.faculty": (p) =>
    `${STAFF_PHOTO_BASE}?empid=${id(p, "empid")}&AspxAutoDetectCookieSupport=1`,
};

/** Registration and employee numbers are alphanumeric; reject anything else. */
function id(params: URLSearchParams, key: string): string {
  const raw = (params.get(key) || "").trim();
  if (!/^[A-Za-z0-9]{1,20}$/.test(raw)) throw new BadRequest(`Invalid ${key}`);
  return encodeURIComponent(raw);
}

function num(params: URLSearchParams, key: string): number {
  const value = parseInt(params.get(key) || "", 10);
  if (!Number.isFinite(value) || value < 1 || value > 20) throw new BadRequest(`Invalid ${key}`);
  return value;
}

class BadRequest extends Error {}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function fetchUpstream(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "*/*",
        Cookie: "AspxAutoDetectCookieSupport=1",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export default async function (req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const action = params.get("action") || "";

  try {
    if (PHOTO_ACTIONS[action]) {
      const response = await fetchUpstream(PHOTO_ACTIONS[action](params));
      if (!response.ok) return json({ error: "upstream_error", status: response.status }, 502);

      return new Response(await response.arrayBuffer(), {
        status: 200,
        headers: {
          "content-type": response.headers.get("content-type") || "image/jpeg",
          "cache-control": "public, max-age=86400",
        },
      });
    }

    const build = ACTIONS[action];
    if (!build) return json({ error: "unknown_action", action }, 400);

    const response = await fetchUpstream(build(params));
    if (!response.ok) return json({ error: "upstream_error", status: response.status }, 502);

    // glearn answers unknown or unauthorised routes with HTTP 200 and the
    // My-GITAM login page, so sniff for JSON rather than trusting the status.
    const text = await response.text();
    const trimmed = text.trimStart();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
      return json({ error: "login_redirect", action }, 502);
    }

    return new Response(text, {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof BadRequest) return json({ error: "bad_request", message: error.message }, 400);
    return json({ error: "proxy_failure", message: String(error) }, 502);
  }
}
