/**
 * glearn-proxy — Supabase Edge Function (Mumbai / ap-south-1).
 *
 * Sole GLearn upstream proxy. React/Next never talks to glearn directly;
 * InsForge auth/DB/services are untouched.
 *
 * Auth: short-lived HMAC pass-token minted by the Next server after the
 * InsForge cookie session is verified. No Supabase Auth, no JWT/JWKS.
 *
 * Invoke: GET /functions/v1/glearn-proxy?action=profile&regdno=...
 *   headers:
 *     apikey: <publishable key>
 *     Authorization: Bearer <hmac-pass-token>
 *     x-region: ap-south-1
 */
import { withSupabase } from 'npm:@supabase/server';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const GLEARN_BASE = Deno.env.get('GLEARN_BASE_URL') || 'https://glearn.gitam.edu';
const PHOTO_BASE = 'https://doeresults.gitam.edu/photo/img.aspx';
const STAFF_PHOTO_BASE = 'https://gstaff.gitam.edu/img1.aspx';

const UPSTREAM_TIMEOUT_MS = intEnv('UPSTREAM_TIMEOUT_MS', 28000);
const MAX_RETRIES = intEnv('MAX_RETRIES', 2); // 1 initial + up to 2 retries max
const MAX_CONCURRENT = intEnv('MAX_CONCURRENT_GLEARN_REQUESTS', 2);
const HMAC_SECRET = Deno.env.get('GLEARN_PROXY_HMAC_SECRET') || '';
const TOKEN_TTL_SEC = 300; // minted tokens valid 5 minutes
const EXPECTED_REGION = 'ap-south-1';

/** Comma-separated browser origins allowed by CORS. */
const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ||
  'https://gitamrepo.vercel.app,http://localhost:3000')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function intEnv(name: string, fallback: number): number {
  const raw = Deno.env.get(name);
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// ---------------------------------------------------------------------------
// Action allow-list (same surface as insforge/functions/gitam-proxy.ts)
// ---------------------------------------------------------------------------

const ACTIONS: Record<string, (p: URLSearchParams) => string> = {
  profile: (p) => `${GLEARN_BASE}/Student/getstudentdetails?id=${id(p, 'regdno')}`,

  'fees.tuition': (p) => `${GLEARN_BASE}/student/gettuitionfee?regno=${id(p, 'regdno')}`,
  'fees.other': (p) => `${GLEARN_BASE}/student/getotherfee?regno=${id(p, 'regdno')}`,
  'fees.evaluation': (p) => `${GLEARN_BASE}/student/getevaulfee?regno=${id(p, 'regdno')}`,

  courses: (p) => `${GLEARN_BASE}/Student/getcoursedata?regdno=${id(p, 'regdno')}`,
  credits: (p) => `${GLEARN_BASE}/Student/GetCreditsDataSP?regdno=${id(p, 'regdno')}`,

  'results.semmarks': (p) => `${GLEARN_BASE}/Student/getsemmarksdata?regdno=${id(p, 'regdno')}`,
  'results.internal': (p) => `${GLEARN_BASE}/Student/Getinternalmarks?regdno=${id(p, 'regdno')}`,
  'results.backlogs': (p) => `${GLEARN_BASE}/Student/getbacklogdata?regdno=${id(p, 'regdno')}`,
  'results.assessment': (p) =>
    `${GLEARN_BASE}/Student/Student_assessement?regdno=${id(p, 'regdno')}`,

  sms: (p) =>
    `${GLEARN_BASE}/Student/Student_Smshistorydelts?regno=${id(p, 'regdno')}&semester=${num(
      p,
      'semester',
    )}`,

  'security.details': (p) =>
    `${GLEARN_BASE}/student/getsecuritydetails?regno=${id(p, 'regdno')}`,

  'disciplinary.records': (p) =>
    `${GLEARN_BASE}/Student/GetDisciplinary?regdno=${id(p, 'regdno')}`,

  'residence.current': (p) =>
    `${GLEARN_BASE}/Student/residencedet?regno=${id(p, 'regdno')}&type=regdet`,
  'residence.history': (p) =>
    `${GLEARN_BASE}/Student/residencedet?regno=${id(p, 'regdno')}&type=reghisdet`,
};

const PHOTO_ACTIONS: Record<string, (p: URLSearchParams) => string> = {
  'photo.student': (p) => `${PHOTO_BASE}?id=${id(p, 'regdno')}`,
  'photo.faculty': (p) =>
    `${STAFF_PHOTO_BASE}?empid=${id(p, 'empid')}&AspxAutoDetectCookieSupport=1`,
};

function id(params: URLSearchParams, key: string): string {
  const raw = (params.get(key) || '').trim();
  if (!/^[A-Za-z0-9]{1,20}$/.test(raw)) throw new BadRequest(`Invalid ${key}`);
  return encodeURIComponent(raw);
}

function num(params: URLSearchParams, key: string): number {
  const value = parseInt(params.get(key) || '', 10);
  if (!Number.isFinite(value) || value < 1 || value > 20) {
    throw new BadRequest(`Invalid ${key}`);
  }
  return value;
}

class BadRequest extends Error {}

// ---------------------------------------------------------------------------
// Errors / responses
// ---------------------------------------------------------------------------

type ErrorClass =
  | 'UPSTREAM_TIMEOUT'
  | 'UPSTREAM_429'
  | 'UPSTREAM_5XX'
  | 'UPSTREAM_AUTH_ERROR'
  | 'UPSTREAM_NETWORK_ERROR'
  | 'AUTH_INVALID'
  | 'AUTH_EXPIRED'
  | 'AUTH_MISSING'
  | 'BAD_REQUEST';

class ClassifiedError extends Error {
  constructor(
    public readonly cls: ErrorClass,
    message: string,
    public readonly status = 502,
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'access-control-allow-origin': allowed,
    'access-control-allow-headers': 'authorization, apikey, content-type, x-region',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}

// ---------------------------------------------------------------------------
// HMAC pass-token verification (WebCrypto)
// ---------------------------------------------------------------------------

function b64urlDecode(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Token format: base64url(jsonPayload) + "." + base64url(hmacSha256(payloadBytes))
 * Payload: { sub, exp, iat } — exp is epoch seconds.
 */
async function verifyPassToken(token: string): Promise<{ sub: string }> {
  if (!HMAC_SECRET) {
    throw new ClassifiedError('AUTH_INVALID', 'server misconfigured', 500);
  }

  const parts = token.split('.');
  if (parts.length !== 2) throw new ClassifiedError('AUTH_INVALID', 'malformed token', 401);

  let payloadBytes: Uint8Array;
  let payload: { sub?: string; exp?: number; iat?: number };
  try {
    payloadBytes = b64urlDecode(parts[0]);
    payload = JSON.parse(new TextDecoder().decode(payloadBytes));
  } catch {
    throw new ClassifiedError('AUTH_INVALID', 'malformed payload', 401);
  }

  if (!payload.sub || typeof payload.exp !== 'number') {
    throw new ClassifiedError('AUTH_INVALID', 'missing claims', 401);
  }
  if (payload.exp * 1000 < Date.now()) {
    throw new ClassifiedError('AUTH_EXPIRED', 'token expired', 401);
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(HMAC_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, payloadBytes as BufferSource),
  );
  const expected = b64urlDecode(parts[1]);
  if (sig.length !== expected.length) {
    throw new ClassifiedError('AUTH_INVALID', 'bad signature', 401);
  }
  // Constant-time compare
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig[i] ^ expected[i];
  if (diff !== 0) throw new ClassifiedError('AUTH_INVALID', 'bad signature', 401);

  return { sub: payload.sub };
}

// ---------------------------------------------------------------------------
// Upstream fetch with timeout + classified errors + bounded retries
// ---------------------------------------------------------------------------

interface UpstreamResult {
  response: Response;
  ttfbMs: number;
  totalMs: number;
  retryCount: number;
}

async function fetchUpstreamOnce(url: string): Promise<{ response: Response; ttfbMs: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  const start = performance.now();
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: '*/*',
        Cookie: 'AspxAutoDetectCookieSupport=1',
      },
    });
    const ttfbMs = Math.round(performance.now() - start);
    return { response, ttfbMs };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (controller.signal.aborted || msg.includes('abort') || msg.includes('Abort')) {
      throw new ClassifiedError('UPSTREAM_TIMEOUT', 'upstream timeout', 504);
    }
    throw new ClassifiedError('UPSTREAM_NETWORK_ERROR', 'network error', 502);
  } finally {
    clearTimeout(timer);
  }
}

function classifyStatus(status: number): ErrorClass | null {
  if (status === 429) return 'UPSTREAM_429';
  if (status === 401 || status === 403) return 'UPSTREAM_AUTH_ERROR';
  if (status >= 500) return 'UPSTREAM_5XX';
  return null;
}

function isRetryable(cls: ErrorClass): boolean {
  return cls === 'UPSTREAM_TIMEOUT' || cls === 'UPSTREAM_429' || cls === 'UPSTREAM_5XX' ||
    cls === 'UPSTREAM_NETWORK_ERROR';
}

function backoffMs(attempt: number): number {
  // exponential + full jitter, capped at 2s
  const base = Math.min(250 * 2 ** attempt, 2000);
  return Math.floor(Math.random() * base);
}

async function fetchUpstream(url: string): Promise<UpstreamResult> {
  let retryCount = 0;
  let lastError: ClassifiedError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      retryCount++;
      await new Promise((r) => setTimeout(r, backoffMs(attempt - 1)));
    }
    try {
      const { response, ttfbMs } = await fetchUpstreamOnce(url);

      if (!response.ok) {
        const cls = classifyStatus(response.status);
        try {
          await response.body?.cancel();
        } catch {
          /* ignore */
        }
        if (cls && isRetryable(cls) && attempt < MAX_RETRIES) {
          lastError = new ClassifiedError(cls, `upstream ${response.status}`, 502);
          continue;
        }
        if (cls === 'UPSTREAM_429') throw new ClassifiedError(cls, 'rate limited', 429);
        if (cls === 'UPSTREAM_AUTH_ERROR') {
          throw new ClassifiedError(cls, 'upstream auth', 502);
        }
        throw new ClassifiedError(cls || 'UPSTREAM_5XX', `upstream ${response.status}`, 502);
      }

      // HTML body => login redirect page (glearn quirk)
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        try {
          await response.body?.cancel();
        } catch {
          /* ignore */
        }
        throw new ClassifiedError('UPSTREAM_AUTH_ERROR', 'login_redirect', 502);
      }

      return { response, ttfbMs, totalMs: 0, retryCount };
    } catch (error) {
      if (error instanceof ClassifiedError) {
        lastError = error;
        if (isRetryable(error.cls) && attempt < MAX_RETRIES) continue;
        // attach retry count for telemetry via property
        (error as ClassifiedError & { retryCount?: number }).retryCount = retryCount;
        throw error;
      }
      throw new ClassifiedError('UPSTREAM_NETWORK_ERROR', String(error), 502);
    }
  }

  const err = lastError || new ClassifiedError('UPSTREAM_NETWORK_ERROR', 'exhausted', 502);
  (err as ClassifiedError & { retryCount?: number }).retryCount = retryCount;
  throw err;
}

// ---------------------------------------------------------------------------
// In-process singleflight + concurrency gate (best-effort, not durable)
// ---------------------------------------------------------------------------

const inflight = new Map<string, Promise<UpstreamResult>>();
let active = 0;
const waitQueue: Array<() => void> = [];

async function acquireSlot(): Promise<void> {
  if (active < MAX_CONCURRENT) {
    active++;
    return;
  }
  await new Promise<void>((resolve) => waitQueue.push(resolve));
  active++;
}

function releaseSlot(): void {
  active--;
  const next = waitQueue.shift();
  if (next) next();
}

// ---------------------------------------------------------------------------
// Telemetry
// ---------------------------------------------------------------------------

interface Telemetry {
  region: string;
  upstream: string;
  action: string;
  status: number;
  auth_validation_time: number;
  glearn_request_start: number;
  ttfb_ms: number | null;
  total_upstream_duration: number;
  duration_ms: number;
  response_bytes: number | null;
  retry_count: number;
  request_start: string;
}

function logTelemetry(t: Telemetry): void {
  // Structured, credential-free. Safe for edge logs.
  console.log(JSON.stringify(t));
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

const handler = async (req: Request): Promise<Response> => {
  const requestStart = performance.now();
  const requestStartIso = new Date().toISOString();
  const region = Deno.env.get('SB_REGION') || 'unknown';
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  const authStart = performance.now();

  // --- HMAC pass-token ---
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return json({ error: 'AUTH_MISSING' }, 401, cors);
  }

  let subject: string;
  try {
    const verified = await verifyPassToken(token);
    subject = verified.sub;
  } catch (error) {
    if (error instanceof ClassifiedError) {
      return json({ error: error.cls }, error.status, cors);
    }
    return json({ error: 'AUTH_INVALID' }, 401, cors);
  }
  const authValidationTime = Math.round(performance.now() - authStart);

  // --- Parse action ---
  const params = new URL(req.url).searchParams;
  const action = params.get('action') || '';
  const glearnRequestStart = performance.now();

  try {
    // Photo actions: binary relay
    if (PHOTO_ACTIONS[action]) {
      const url = PHOTO_ACTIONS[action](params);
      await acquireSlot();
      try {
        const { response, ttfbMs } = await fetchUpstream(url);
        const buf = await response.arrayBuffer();
        const durationMs = Math.round(performance.now() - requestStart);
        logTelemetry({
          region,
          upstream: 'glearn-photo',
          action,
          status: 200,
          auth_validation_time: authValidationTime,
          glearn_request_start: Math.round(glearnRequestStart),
          ttfb_ms: ttfbMs,
          total_upstream_duration: ttfbMs,
          duration_ms: durationMs,
          response_bytes: buf.byteLength,
          retry_count: 0,
          request_start: requestStartIso,
        });
        return new Response(buf, {
          status: 200,
          headers: {
            'content-type': response.headers.get('content-type') || 'image/jpeg',
            'cache-control': 'public, max-age=86400',
            ...cors,
            'x-sb-edge-region': region,
          },
        });
      } finally {
        releaseSlot();
      }
    }

    const build = ACTIONS[action];
    if (!build) return json({ error: 'unknown_action', action }, 400, cors);

    const upstreamUrl = build(params);
    // Singleflight key includes subject so different users don't share bodies
    // unnecessarily, but same action+params coalesce.
    const key = `${action}|${params.toString()}|${subject}`;

    let pending = inflight.get(key);
    if (!pending) {
      pending = (async () => {
        await acquireSlot();
        try {
          return await fetchUpstream(upstreamUrl);
        } finally {
          releaseSlot();
        }
      })();
      inflight.set(key, pending);
      // Detach a rejection-aware cleaner: an unhandled rejection from this
      // chain crashes the edge isolate (empty gateway 503).
      pending
        .finally(() => {
          if (inflight.get(key) === pending) inflight.delete(key);
        })
        .catch(() => {
          /* handled by the awaiter below */
        });
    }

    const result = await pending;
    const durationMs = Math.round(performance.now() - requestStart);
    const upstreamDuration = Math.round(performance.now() - glearnRequestStart);
    const retryCount = (result as UpstreamResult & { retryCount?: number }).retryCount ??
      result.retryCount ?? 0;

    // Peek size without buffering full body when possible
    let responseBytes: number | null = null;
    const lenHeader = result.response.headers.get('content-length');
    if (lenHeader) responseBytes = parseInt(lenHeader, 10);

    logTelemetry({
      region,
      upstream: 'glearn',
      action,
      status: result.response.status,
      auth_validation_time: authValidationTime,
      glearn_request_start: Math.round(glearnRequestStart),
      ttfb_ms: result.ttfbMs,
      total_upstream_duration: upstreamDuration,
      duration_ms: durationMs,
      response_bytes: responseBytes,
      retry_count: retryCount,
      request_start: requestStartIso,
    });

    if (region !== EXPECTED_REGION) {
      console.warn(JSON.stringify({ warning: 'REGION_MISMATCH', expected: EXPECTED_REGION, actual: region }));
    }

    return new Response(result.response.body, {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        ...cors,
        'x-sb-edge-region': region,
      },
    });
  } catch (error) {
    const durationMs = Math.round(performance.now() - requestStart);
    if (error instanceof BadRequest) {
      return json({ error: 'bad_request', message: error.message }, 400, cors);
    }
    if (error instanceof ClassifiedError) {
      const retryCount = (error as ClassifiedError & { retryCount?: number }).retryCount ?? 0;
      logTelemetry({
        region,
        upstream: 'glearn',
        action,
        status: error.status,
        auth_validation_time: authValidationTime,
        glearn_request_start: Math.round(glearnRequestStart),
        ttfb_ms: null,
        total_upstream_duration: Math.round(performance.now() - glearnRequestStart),
        duration_ms: durationMs,
        response_bytes: null,
        retry_count: retryCount,
        request_start: requestStartIso,
      });
      return json({ error: error.cls, message: error.message }, error.status, cors);
    }
    logTelemetry({
      region,
      upstream: 'glearn',
      action,
      status: 500,
      auth_validation_time: authValidationTime,
      glearn_request_start: Math.round(glearnRequestStart),
      ttfb_ms: null,
      total_upstream_duration: 0,
      duration_ms: durationMs,
      response_bytes: null,
      retry_count: 0,
      request_start: requestStartIso,
    });
    return json({ error: 'proxy_failure' }, 500, cors);
  }
};

// Platform JWT check is disabled (config.toml verify_jwt=false); we accept
// publishable-key callers (Next server sends apikey) + HMAC in Authorization.
export default {
  fetch: withSupabase(
    {
      auth: 'publishable',
      cors: {
        headers: {
          'access-control-allow-origin': ALLOWED_ORIGINS[0],
          'access-control-allow-headers': 'authorization, apikey, content-type, x-region',
          'access-control-allow-methods': 'GET, OPTIONS',
        },
      },
    },
    handler,
  ),
};
