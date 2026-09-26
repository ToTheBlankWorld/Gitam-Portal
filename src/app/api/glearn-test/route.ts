import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { mintGlearnPassToken, verifyGlearnPassToken } from "@/lib/gitam/glearn-token";

/**
 * Isolated test path for the Supabase Mumbai glearn-proxy (STEP 17).
 *
 * GET /api/glearn-test?action=profile&regdno=2023001154
 *
 * Requires a valid InsForge cookie session. Never exposes GLearn credentials
 * or the HMAC secret to the browser.
 */
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "profile";
  const regdno = searchParams.get("regdno") || session.studentId || session.userId;

  if (!/^[A-Za-z0-9]{1,20}$/.test(regdno)) {
    return NextResponse.json({ success: false, error: "Invalid regdno" }, { status: 400 });
  }

  const proxyUrl = process.env.GLEARN_PROXY_URL;
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!proxyUrl || !publishable) {
    return NextResponse.json(
      { success: false, error: "glearn-proxy not configured" },
      { status: 503 },
    );
  }

  let token: string;
  try {
    token = mintGlearnPassToken(regdno);
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "mint failed" },
      { status: 500 },
    );
  }

  const region = "ap-south-1";
  const url = new URL(proxyUrl);
  url.searchParams.set("action", action);
  url.searchParams.set("regdno", regdno);
  url.searchParams.set("forceFunctionRegion", region);
  const semester = searchParams.get("semester");
  if (semester) url.searchParams.set("semester", semester);
  const type = searchParams.get("type");
  if (type) url.searchParams.set("type", type);

  const started = Date.now();
  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json, text/plain, */*",
        apikey: publishable,
        Authorization: `Bearer ${token}`,
        "x-region": region,
      },
      signal: AbortSignal.timeout(45000),
      cache: "no-store",
    });

    const elapsed = Date.now() - started;
    const edgeRegion = response.headers.get("x-sb-edge-region") || "unknown";
    const text = await response.text();

    // Local token self-check for diagnostics (not a substitute for edge verify).
    const localTokenOk = Boolean(verifyGlearnPassToken(token));

    return NextResponse.json({
      success: response.ok,
      status: response.status,
      elapsed_ms: elapsed,
      edge_region: edgeRegion,
      expected_region: region,
      region_match: edgeRegion === region,
      local_token_ok: localTokenOk,
      action,
      regdno,
      body_preview: text.slice(0, 500),
      body_bytes: text.length,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        elapsed_ms: Date.now() - started,
      },
      { status: 504 },
    );
  }
}
