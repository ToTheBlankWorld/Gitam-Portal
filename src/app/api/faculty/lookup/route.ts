import { NextRequest, NextResponse } from "next/server";

const FETCH_TIMEOUT = 30000;

// gstaff always answers 200 with a JPEG. When the employee ID has no photo on
// record it serves a grey silhouette placeholder that measures ~5.9 KB, while a
// real portrait measures 20 KB and up. Size is the only signal available - the
// response carries no headers or body text that distinguish the two.
const PLACEHOLDER_MAX_BYTES = 8000;

export async function GET(request: NextRequest) {
  const empId = request.nextUrl.searchParams.get("empid")?.trim();

  if (!empId) {
    return NextResponse.json({ success: false, error: "Employee ID required" }, { status: 400 });
  }

  if (!/^\d{1,10}$/.test(empId)) {
    return NextResponse.json(
      { success: false, error: "Employee ID must be numeric" },
      { status: 400 }
    );
  }

  const proxyBase = process.env.GITAM_PROXY_URL;
  if (!proxyBase) {
    return NextResponse.json(
      { success: false, error: "Photo service not configured" },
      { status: 200 }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  try {
    // Served through the InsForge proxy so the upstream staff-photo host
    // never appears in site code or the browser's network tab.
    const url = `${proxyBase}?action=photo.faculty&empid=${encodeURIComponent(empId)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        Cookie: "AspxAutoDetectCookieSupport=1",
      },
    });

    if (!response.ok) {
      return NextResponse.json({
        success: true,
        employeeId: empId,
        found: false,
        photo: null,
        reason: "upstream",
      });
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const found = buffer.byteLength > PLACEHOLDER_MAX_BYTES;
    const contentType = response.headers.get("content-type")?.split(";")[0] || "image/jpeg";

    return NextResponse.json({
      success: true,
      employeeId: empId,
      found,
      bytes: buffer.byteLength,
      // Inlined so the browser does not have to re-request the same bytes.
      photo: found ? `data:${contentType};base64,${buffer.toString("base64")}` : null,
    });
  } catch (error) {
    console.error("[API] Faculty lookup failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not reach the GITAM staff directory" },
      { status: 200 }
    );
  } finally {
    clearTimeout(timer);
  }
}
