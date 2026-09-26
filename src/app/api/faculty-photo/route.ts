import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const empId = searchParams.get("empid");

  if (!empId) {
    return NextResponse.json({ error: "Employee ID required" }, { status: 400 });
  }

  try {
    // Served through the InsForge proxy so the upstream staff-photo host
    // never appears in site code or the browser's network tab.
    const proxyBase = process.env.GITAM_PROXY_URL;
    if (!proxyBase) {
      return NextResponse.json({ error: "Photo service not configured" }, { status: 503 });
    }
    const photoUrl = `${proxyBase}?action=photo.faculty&empid=${encodeURIComponent(empId)}`;
    
    const response = await fetch(photoUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Cookie": "AspxAutoDetectCookieSupport=1",
      },
    });

    if (!response.ok) {
      // Return a placeholder/error
      return NextResponse.json({ error: "Failed to fetch photo" }, { status: response.status });
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    const imageBuffer = await response.arrayBuffer();

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("[API] Error fetching faculty photo:", error);
    return NextResponse.json({ error: "Failed to fetch photo" }, { status: 500 });
  }
}
