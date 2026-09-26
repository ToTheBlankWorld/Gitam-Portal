import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const regdno = request.nextUrl.searchParams.get("regdno");

    if (!regdno) {
      return NextResponse.json(
        { error: "Registration number is required" },
        { status: 400 }
      );
    }

    console.log(`[Student Photo API] Fetching photo for: ${regdno}`);

    // Served through the InsForge proxy so the upstream photo host never
    // appears in site code or the browser's network tab.
    const proxyBase = process.env.GITAM_PROXY_URL;
    if (!proxyBase) {
      console.error("[Student Photo API] GITAM_PROXY_URL is unset");
      return NextResponse.redirect(
        `https://ui-avatars.com/api/?name=${encodeURIComponent(regdno)}&background=f7ad19&color=121212&size=224`
      );
    }
    const photoUrl = `${proxyBase}?action=photo.student&regdno=${encodeURIComponent(regdno)}`;
    
    try {
      const response = await fetch(photoUrl, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });

      if (!response.ok) {
        console.log(`[Student Photo API] Response not OK for ${regdno}, status: ${response.status}`);
        // Return a placeholder avatar if photo not found
        return NextResponse.redirect(
          `https://ui-avatars.com/api/?name=${encodeURIComponent(regdno)}&background=f7ad19&color=121212&size=224`
        );
      }

      const contentType = response.headers.get("content-type");
      const imageBuffer = await response.arrayBuffer();

      console.log(`[Student Photo API] Photo found for ${regdno}, size: ${imageBuffer.byteLength} bytes`);

      return new NextResponse(imageBuffer, {
        status: 200,
        headers: {
          "Content-Type": contentType || "image/jpeg",
          "Cache-Control": "public, max-age=86400", // Cache for 24 hours
        },
      });
    } catch (fetchError) {
      console.error(`[Student Photo API] Fetch error for ${regdno}:`, fetchError);
      // Return placeholder avatar on error
      return NextResponse.redirect(
        `https://ui-avatars.com/api/?name=${encodeURIComponent(regdno)}&background=f7ad19&color=121212&size=224`
      );
    }
  } catch (error) {
    console.error("[Student Photo API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch student photo" },
      { status: 500 }
    );
  }
}
