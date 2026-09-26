/**
 * STEP 17/18 — glearn-proxy tests + InsForge SG vs Supabase Mumbai benchmark.
 *
 * Usage: npx tsx scripts/glearn-bench.ts
 *
 * Reads SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, GLEARN_PROXY_HMAC_SECRET,
 * GLEARN_PROXY_URL, GITAM_PROXY_URL from .env.local (dotenv not required —
 * we parse the file ourselves to avoid adding a dependency).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHmac, randomBytes } from "node:crypto";

// --- load .env.local ---
const envPath = resolve(process.cwd(), ".env.local");
const env: Record<string, string> = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2];
}

const SUPABASE_URL = env.SUPABASE_URL || "";
const PUBLISHABLE = env.SUPABASE_PUBLISHABLE_KEY || "";
const HMAC_SECRET = env.GLEARN_PROXY_HMAC_SECRET || "";
const GLEARN_PROXY_URL = env.GLEARN_PROXY_URL || "";
const INSFORGE_PROXY_URL = env.GITAM_PROXY_URL || "";
const REGION = "ap-south-1";
const REGDNO = process.env.REGDNO || "2023001154";
const ACTION = process.env.ACTION || "profile";

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function mintToken(sub: string, ttlSec = 300): string {
  const iat = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({ sub, iat, exp: iat + ttlSec }), "utf8");
  const sig = createHmac("sha256", HMAC_SECRET).update(payload).digest();
  return `${b64url(payload)}.${b64url(sig)}`;
}

interface Sample {
  ok: boolean;
  status: number;
  ms: number;
  bytes: number;
  region?: string | null;
  error?: string;
}

async function hitSupabase(action: string, regdno: string, token?: string): Promise<Sample> {
  const url = new URL(GLEARN_PROXY_URL);
  url.searchParams.set("action", action);
  url.searchParams.set("regdno", regdno);
  url.searchParams.set("forceFunctionRegion", REGION);
  const start = performance.now();
  try {
    const res = await fetch(url, {
      headers: {
        apikey: PUBLISHABLE,
        Authorization: `Bearer ${token ?? mintToken(regdno)}`,
        "x-region": REGION,
      },
      signal: AbortSignal.timeout(50000),
    });
    const buf = await res.arrayBuffer();
    return {
      ok: res.ok,
      status: res.status,
      ms: Math.round(performance.now() - start),
      bytes: buf.byteLength,
      region: res.headers.get("x-sb-edge-region"),
    };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      ms: Math.round(performance.now() - start),
      bytes: 0,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

async function hitInsForge(action: string, regdno: string): Promise<Sample> {
  const url = new URL(INSFORGE_PROXY_URL);
  url.searchParams.set("action", action);
  url.searchParams.set("regdno", regdno);
  const start = performance.now();
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(50000),
    });
    const buf = await res.arrayBuffer();
    return {
      ok: res.ok,
      status: res.status,
      ms: Math.round(performance.now() - start),
      bytes: buf.byteLength,
    };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      ms: Math.round(performance.now() - start),
      bytes: 0,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function summarize(name: string, samples: Sample[]): void {
  const ok = samples.filter((s) => s.ok);
  const lat = ok.map((s) => s.ms).sort((a, b) => a - b);
  const statuses = new Map<number, number>();
  for (const s of samples) statuses.set(s.status, (statuses.get(s.status) || 0) + 1);
  const regions = new Set(samples.map((s) => s.region).filter(Boolean));
  const avgBytes = ok.length
    ? Math.round(ok.reduce((a, s) => a + s.bytes, 0) / ok.length)
    : 0;

  console.log(`\n=== ${name} ===`);
  console.log(`n=${samples.length} ok=${ok.length} fail=${samples.length - ok.length}`);
  console.log(
    `p50=${percentile(lat, 50)}ms p90=${percentile(lat, 90)}ms p95=${percentile(lat, 95)}ms p99=${percentile(lat, 99)}ms max=${lat[lat.length - 1] ?? 0}ms`,
  );
  console.log(`statuses: ${JSON.stringify(Object.fromEntries(statuses))}`);
  console.log(`avg_bytes=${avgBytes}`);
  if (regions.size) console.log(`regions: ${[...regions].join(", ")}`);
  const errors = samples.filter((s) => !s.ok).map((s) => s.error || `status ${s.status}`);
  if (errors.length) console.log(`errors: ${errors.slice(0, 5).join(" | ")}`);
}

async function runConcurrency(
  label: string,
  fn: () => Promise<Sample>,
  concurrency: number,
  total: number,
): Promise<Sample[]> {
  const results: Sample[] = [];
  let i = 0;
  async function worker() {
    while (i < total) {
      const idx = i++;
      results[idx] = await fn();
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, total) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function authTests(): Promise<void> {
  console.log("\n--- STEP 17 auth tests ---");

  // 1. valid
  const valid = await hitSupabase("profile", REGDNO);
  console.log(`valid token: ok=${valid.ok} status=${valid.status} region=${valid.region} ms=${valid.ms}`);

  // 2. missing Authorization
  {
    const url = new URL(GLEARN_PROXY_URL);
    url.searchParams.set("action", "profile");
    url.searchParams.set("regdno", REGDNO);
    const res = await fetch(url, { headers: { apikey: PUBLISHABLE } });
    console.log(`missing auth: status=${res.status} body=${(await res.text()).slice(0, 120)}`);
  }

  // 3. garbage token
  const bad = await hitSupabase("profile", REGDNO, "not-a-valid-token");
  console.log(`invalid token: ok=${bad.ok} status=${bad.status}`);

  // 4. expired token
  const expired = mintToken(REGDNO, -60);
  const exp = await hitSupabase("profile", REGDNO, expired);
  console.log(`expired token: ok=${exp.ok} status=${exp.status}`);

  // 5. missing apikey (publishable auth should reject)
  {
    const url = new URL(GLEARN_PROXY_URL);
    url.searchParams.set("action", "profile");
    url.searchParams.set("regdno", REGDNO);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${mintToken(REGDNO)}` },
    });
    console.log(`missing apikey: status=${res.status}`);
  }

  // 6. malformed action / bad regdno
  const badReg = await hitSupabase("profile", "!!!bad!!!");
  console.log(`bad regdno: status=${badReg.status}`);

  // 7. unknown action
  {
    const url = new URL(GLEARN_PROXY_URL);
    url.searchParams.set("action", "nope");
    url.searchParams.set("regdno", REGDNO);
    const res = await fetch(url, {
      headers: {
        apikey: PUBLISHABLE,
        Authorization: `Bearer ${mintToken(REGDNO)}`,
        "x-region": REGION,
      },
    });
    console.log(`unknown action: status=${res.status} body=${(await res.text()).slice(0, 120)}`);
  }

  // 8. CORS preflight
  {
    const res = await fetch(GLEARN_PROXY_URL, {
      method: "OPTIONS",
      headers: {
        Origin: "https://gitamrepo.vercel.app",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization,apikey",
      },
    });
    console.log(
      `CORS preflight: status=${res.status} allow-origin=${res.headers.get("access-control-allow-origin")}`,
    );
  }
}

async function main(): Promise<void> {
  console.log("Config:");
  console.log(`  SUPABASE_URL=${SUPABASE_URL}`);
  console.log(`  GLEARN_PROXY_URL=${GLEARN_PROXY_URL}`);
  console.log(`  INSFORGE_PROXY_URL=${INSFORGE_PROXY_URL}`);
  console.log(`  publishable set=${Boolean(PUBLISHABLE)} hmac set=${Boolean(HMAC_SECRET)}`);
  console.log(`  action=${ACTION} regdno=${REGDNO}`);

  await authTests();

  const concurrencies = [1, 2, 5];
  const perCell = 6; // samples per concurrency cell

  for (const c of concurrencies) {
    console.log(`\n--- concurrency=${c} (n=${perCell}) ---`);

    const supa = await runConcurrency(
      `supabase-c${c}`,
      () => hitSupabase(ACTION, REGDNO),
      c,
      perCell,
    );
    summarize(`Supabase Mumbai c=${c}`, supa);

    if (INSFORGE_PROXY_URL) {
      const ins = await runConcurrency(
        `insforge-c${c}`,
        () => hitInsForge(ACTION, REGDNO),
        c,
        perCell,
      );
      summarize(`InsForge Singapore c=${c}`, ins);
    }

    // Brief pause between cells so we don't hammer upstream for minutes.
    await new Promise((r) => setTimeout(r, 1500));
  }

  console.log("\nDone.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
