/**
 * Complete Supabase Proxy Endpoint
 * 
 * This acts as a replacement for the real Supabase URL.
 * The browser thinks it's talking to Supabase, but it's actually going through our proxy.
 * This allows us to bypass ISP-level DNS blocking.
 */

import { NextRequest, NextResponse } from "next/server";

const REAL_SUPABASE_URL = "https://iablqyjyerpumszenbqa.supabase.co";

async function proxyRequest(url: string, options: RequestInit & { fullPath: string }): Promise<Response> {
  const fullUrl = `${REAL_SUPABASE_URL}${options.fullPath}`;
  
  console.log(`\n[Supabase Proxy] ${options.method || "GET"} ${options.fullPath}`);
  console.log(`[Supabase Proxy] Forwarding to: ${fullUrl.substring(0, 100)}...`);

  const startTime = Date.now();

  try {
    const response = await fetch(fullUrl, {
      method: options.method || "GET",
      headers: options.headers,
      body: options.body,
    });

    const elapsed = Date.now() - startTime;
    console.log(`[Supabase Proxy] ✅ Response: ${response.status} (${elapsed}ms)`);

    // For redirects (like auth), we need to rewrite the Location header
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (location && location.includes("iablqyjyerpumszenbqa.supabase.co")) {
        console.log(`[Supabase Proxy] 🔄 Detected redirect, rewriting location`);
        // Rewrite the redirect to go back through our proxy
        // This ensures the browser stays on our domain
        const newLocation = location.replace(
          "https://iablqyjyerpumszenbqa.supabase.co",
          `/api/supabase-proxy-endpoint`
        );
        console.log(`[Supabase Proxy] Original redirect: ${location.substring(0, 80)}...`);
        console.log(`[Supabase Proxy] New redirect: ${newLocation.substring(0, 80)}...`);
        
        const newResponse = new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: new Headers(response.headers),
        });
        newResponse.headers.set("location", newLocation);
        return newResponse;
      }
    }

    return response;
  } catch (error) {
    const elapsed = Date.now() - startTime;
    console.error(`[Supabase Proxy] ❌ Error after ${elapsed}ms:`, error instanceof Error ? error.message : String(error));
    throw error;
  }
}

export async function GET(request: NextRequest) {
  try {
    const fullPath = request.nextUrl.pathname.replace("/api/supabase-proxy-endpoint", "") + request.nextUrl.search;
    
    console.log("\n=== SUPABASE PROXY GET ===");
    console.log(`📍 Path: ${fullPath}`);
    console.log(`🔑 Auth header: ${request.headers.get("authorization") ? "Present" : "Missing"}`);

    const response = await proxyRequest(request.url, {
      method: "GET",
      headers: Object.fromEntries(request.headers),
      fullPath,
    });

    console.log("=== END PROXY GET ===\n");
    return response;
  } catch (error) {
    console.error("\n❌ SUPABASE PROXY GET ERROR");
    console.error(error);
    console.error("=== END ERROR ===\n");
    
    return NextResponse.json(
      { error: "Proxy error", details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const fullPath = request.nextUrl.pathname.replace("/api/supabase-proxy-endpoint", "") + request.nextUrl.search;
    const body = await request.text();

    console.log("\n=== SUPABASE PROXY POST ===");
    console.log(`📍 Path: ${fullPath}`);
    console.log(`📦 Body size: ${body.length} bytes`);
    console.log(`🔑 Auth header: ${request.headers.get("authorization") ? "Present" : "Missing"}`);

    const response = await proxyRequest(request.url, {
      method: "POST",
      headers: Object.fromEntries(request.headers),
      body,
      fullPath,
    });

    console.log("=== END PROXY POST ===\n");
    return response;
  } catch (error) {
    console.error("\n❌ SUPABASE PROXY POST ERROR");
    console.error(error);
    console.error("=== END ERROR ===\n");
    
    return NextResponse.json(
      { error: "Proxy error", details: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const fullPath = request.nextUrl.pathname.replace("/api/supabase-proxy-endpoint", "") + request.nextUrl.search;
    const body = await request.text();

    console.log("\n=== SUPABASE PROXY PUT ===");
    console.log(`📍 Path: ${fullPath}`);

    const response = await proxyRequest(request.url, {
      method: "PUT",
      headers: Object.fromEntries(request.headers),
      body,
      fullPath,
    });

    console.log("=== END PROXY PUT ===\n");
    return response;
  } catch (error) {
    console.error("\n❌ SUPABASE PROXY PUT ERROR");
    console.error(error);
    
    return NextResponse.json(
      { error: "Proxy error", details: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const fullPath = request.nextUrl.pathname.replace("/api/supabase-proxy-endpoint", "") + request.nextUrl.search;

    console.log("\n=== SUPABASE PROXY DELETE ===");
    console.log(`📍 Path: ${fullPath}`);

    const response = await proxyRequest(request.url, {
      method: "DELETE",
      headers: Object.fromEntries(request.headers),
      fullPath,
    });

    console.log("=== END PROXY DELETE ===\n");
    return response;
  } catch (error) {
    console.error("\n❌ SUPABASE PROXY DELETE ERROR");
    console.error(error);
    
    return NextResponse.json(
      { error: "Proxy error", details: String(error) },
      { status: 500 }
    );
  }
}

export async function OPTIONS(request: NextRequest) {
  console.log("[Supabase Proxy] OPTIONS request");
  return NextResponse.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    }
  );
}
