/**
 * Supabase Auth Proxy
 * 
 * Proxies auth requests through Vercel to bypass ISP DNS blocking
 * This allows Google OAuth login to work even when ISP blocks Supabase
 */

import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL = "https://iablqyjyerpumszenbqa.supabase.co";

export async function GET(request: NextRequest) {
  try {
    console.log("\n=== AUTH PROXY GET ===");
    console.log(`⏱️  Time: ${new Date().toISOString()}`);
    
    // Get all query parameters
    const params = Object.fromEntries(request.nextUrl.searchParams);
    console.log(`📍 Auth path: /auth/v1/${request.nextUrl.pathname.split("/").pop()}`);
    console.log(`🔑 Parameters:`, Object.keys(params).join(", "));

    // Build the full auth URL
    const pathname = request.nextUrl.pathname.replace("/api/auth-proxy", "");
    const queryString = request.nextUrl.search;
    const fullUrl = `${SUPABASE_URL}${pathname}${queryString}`;
    
    console.log(`🌐 Full URL: ${fullUrl}`);
    console.log(`⏳ Fetching from Supabase...`);
    const startTime = Date.now();

    const response = await fetch(fullUrl, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const elapsed = Date.now() - startTime;
    console.log(`✅ Response received in ${elapsed}ms: ${response.status}`);

    // For OAuth redirects, we need to pass through the response as-is
    if (response.status === 302 || response.status === 307 || response.status === 308) {
      const location = response.headers.get("location");
      console.log(`📍 Redirect to: ${location}`);
      // Rewrite the redirect to go through our proxy
      if (location && location.includes("iablqyjyerpumszenbqa.supabase.co")) {
        const newLocation = location.replace(
          "iablqyjyerpumszenbqa.supabase.co",
          request.headers.get("host") || "localhost:3000"
        ).replace(
          "https://",
          `${request.nextUrl.protocol}//api/auth-proxy-bridge?url=`
        );
        console.log(`🔄 Rewritten redirect to: ${newLocation}`);
        return NextResponse.redirect(newLocation, { status: response.status });
      }
    }

    const data = await response.text();
    console.log(`✔️  SUCCESS: Auth proxy completed`);
    console.log("=== END AUTH PROXY ===\n");
    
    return new NextResponse(data, { 
      status: response.status,
      headers: response.headers,
    });
  } catch (error) {
    console.error("\n=== AUTH PROXY ERROR ===");
    console.error(`❌ Error:`, error instanceof Error ? error.message : String(error));
    console.error("=== END AUTH ERROR ===\n");
    
    return NextResponse.json(
      { error: "Auth proxy failed" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log("\n=== AUTH PROXY POST ===");
    console.log(`⏱️  Time: ${new Date().toISOString()}`);
    
    const pathname = request.nextUrl.pathname.replace("/api/auth-proxy", "");
    const queryString = request.nextUrl.search;
    const fullUrl = `${SUPABASE_URL}${pathname}${queryString}`;
    
    console.log(`📍 Auth path: ${pathname}`);
    console.log(`🌐 Full URL: ${fullUrl}`);

    const body = await request.text();
    console.log(`📦 Body size: ${body.length} bytes`);
    console.log(`⏳ Fetching from Supabase...`);
    const startTime = Date.now();

    const response = await fetch(fullUrl, {
      method: "POST",
      headers: {
        "Content-Type": request.headers.get("content-type") || "application/json",
      },
      body: body,
    });

    const elapsed = Date.now() - startTime;
    console.log(`✅ Response received in ${elapsed}ms: ${response.status}`);

    const data = await response.text();
    console.log(`✔️  SUCCESS: Auth proxy POST completed`);
    console.log("=== END AUTH PROXY POST ===\n");
    
    return new NextResponse(data, { 
      status: response.status,
      headers: response.headers,
    });
  } catch (error) {
    console.error("\n=== AUTH PROXY POST ERROR ===");
    console.error(`❌ Error:`, error instanceof Error ? error.message : String(error));
    console.error("=== END AUTH ERROR ===\n");
    
    return NextResponse.json(
      { error: "Auth proxy failed" },
      { status: 500 }
    );
  }
}
