/**
 * Supabase Proxy API Route
 * 
 * This route proxies requests to Supabase through Vercel's servers.
 * This bypasses ISP-level DNS blocking (like Jio's blocking of Supabase domains).
 * 
 * Usage:
 * - Client calls: /api/supabase-proxy?path=/functions/v1/quick-task&...
 * - Server forwards to: https://iablqyjyerpumszenbqa.supabase.co/functions/v1/quick-task
 */

import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL = "https://iablqyjyerpumszenbqa.supabase.co";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export async function GET(request: NextRequest) {
  try {
    console.log("\n=== PROXY GET REQUEST ===");
    console.log(`⏱️  Time: ${new Date().toISOString()}`);
    
    // Get the target path from query parameter
    const path = request.nextUrl.searchParams.get("path");
    console.log(`📍 Path requested: ${path}`);

    if (!path) {
      console.log("❌ ERROR: Missing 'path' parameter");
      return NextResponse.json(
        { error: "Missing 'path' parameter" },
        { status: 400 }
      );
    }

    // Build the full URL with all query parameters
    const queryString = Array.from(request.nextUrl.searchParams.entries())
      .filter(([key]) => key !== "path") // Exclude the path param itself
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join("&");

    const fullUrl = `${SUPABASE_URL}${path}${queryString ? "?" + queryString : ""}`;
    console.log(`🌐 Full URL: ${fullUrl}`);
    console.log(`🔑 Auth Key: ${SUPABASE_ANON_KEY ? "Present" : "MISSING!"}`);

    // Forward the request to Supabase
    console.log("⏳ Fetching from Supabase...");
    const startTime = Date.now();
    
    const response = await fetch(fullUrl, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
    });

    const elapsed = Date.now() - startTime;
    console.log(`✅ Response received in ${elapsed}ms`);
    console.log(`📊 Status: ${response.status} ${response.statusText}`);

    const data = await response.json();
    
    if (response.ok) {
      console.log(`✔️  SUCCESS: Proxy request completed`);
      console.log(`📦 Response size: ${JSON.stringify(data).length} bytes`);
    } else {
      console.log(`❌ ERROR: Supabase returned error`);
      console.log(`📄 Error data:`, data);
    }
    
    console.log("=== END PROXY GET ===\n");
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("\n=== PROXY GET ERROR ===");
    console.error(`❌ Error type: ${error instanceof Error ? error.name : typeof error}`);
    console.error(`❌ Error message: ${error instanceof Error ? error.message : String(error)}`);
    console.error(`❌ Error stack:`, error);
    console.error("=== END PROXY ERROR ===\n");
    
    return NextResponse.json(
      { error: "Proxy request failed", details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log("\n=== PROXY POST REQUEST ===");
    console.log(`⏱️  Time: ${new Date().toISOString()}`);
    
    // Get the target path from query parameter
    const path = request.nextUrl.searchParams.get("path");
    console.log(`📍 Path requested: ${path}`);

    if (!path) {
      console.log("❌ ERROR: Missing 'path' parameter");
      return NextResponse.json(
        { error: "Missing 'path' parameter" },
        { status: 400 }
      );
    }

    // Get request body
    const body = await request.json().catch(() => {
      console.log("⚠️  No JSON body provided");
      return {};
    });
    console.log(`📦 Request body size: ${JSON.stringify(body).length} bytes`);

    const fullUrl = `${SUPABASE_URL}${path}`;
    console.log(`🌐 Full URL: ${fullUrl}`);
    console.log(`🔑 Auth Key: ${SUPABASE_ANON_KEY ? "Present" : "MISSING!"}`);

    // Forward the request to Supabase
    console.log("⏳ Fetching from Supabase...");
    const startTime = Date.now();
    
    const response = await fetch(fullUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const elapsed = Date.now() - startTime;
    console.log(`✅ Response received in ${elapsed}ms`);
    console.log(`📊 Status: ${response.status} ${response.statusText}`);

    const data = await response.json();
    
    if (response.ok) {
      console.log(`✔️  SUCCESS: Proxy request completed`);
      console.log(`📦 Response size: ${JSON.stringify(data).length} bytes`);
    } else {
      console.log(`❌ ERROR: Supabase returned error`);
      console.log(`📄 Error data:`, data);
    }
    
    console.log("=== END PROXY POST ===\n");
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("\n=== PROXY POST ERROR ===");
    console.error(`❌ Error type: ${error instanceof Error ? error.name : typeof error}`);
    console.error(`❌ Error message: ${error instanceof Error ? error.message : String(error)}`);
    console.error(`❌ Error stack:`, error);
    console.error("=== END PROXY ERROR ===\n");
    
    return NextResponse.json(
      { error: "Proxy request failed", details: String(error) },
      { status: 500 }
    );
  }
}

export async function OPTIONS(request: NextRequest) {
  console.log("\n[PROXY] OPTIONS request received");
  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    }
  );
}
