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
  console.log(`[Supabase Proxy] Full URL: ${fullUrl}`);

  const startTime = Date.now();

  try {
    const response = await fetch(fullUrl, {
      method: options.method || "GET",
      headers: options.headers,
      body: options.body,
      redirect: "manual", // Don't auto-follow redirects so we can inspect them
    });

    const elapsed = Date.now() - startTime;
    console.log(`[Supabase Proxy] ✅ Response: ${response.status} (${elapsed}ms)`);
    console.log(`[Supabase Proxy] Content-Type: ${response.headers.get("content-type")}`);
    
    // For redirects (like OAuth authorize), we need to rewrite the Location header if it's internal
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      console.log(`[Supabase Proxy] 🔄 Redirect detected: ${location?.substring(0, 80)}`);
      
      if (location && location.includes("iablqyjyerpumszenbqa.supabase.co")) {
        console.log(`[Supabase Proxy] 🔄 Rewriting internal Supabase redirect`);
        // Rewrite the redirect to go back through our proxy
        const newLocation = location.replace(
          "https://iablqyjyerpumszenbqa.supabase.co",
          `/api/supabase-proxy-endpoint`
        );
        console.log(`[Supabase Proxy] ✅ Rewritten location: ${newLocation.substring(0, 80)}`);
        
        // Build new response with rewritten Location header
        const headers = new Headers(response.headers);
        headers.set("location", newLocation);
        
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      } else {
        console.log(`[Supabase Proxy] External redirect - passing through`);
        return response;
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
    
    console.log("\n╔════════════════════════════════════════════════════════════╗");
    console.log("║          SUPABASE PROXY GET REQUEST                        ║");
    console.log("╠════════════════════════════════════════════════════════════╣");
    console.log(`📍 Path: ${fullPath}`);
    console.log(`🌍 Full URL being proxied to: ${REAL_SUPABASE_URL}${fullPath}`);
    console.log(`🔑 Auth header: ${request.headers.get("authorization") ? "✓ Present" : "✗ Missing"}`);
    console.log(`📦 User-Agent: ${request.headers.get("user-agent")?.substring(0, 50)}`);
    console.log("╚════════════════════════════════════════════════════════════╝\n");

    const response = await proxyRequest(request.url, {
      method: "GET",
      headers: Object.fromEntries(request.headers),
      fullPath,
    });

    console.log("📤 Proxy GET - Successfully returning response\n");
    return response;
  } catch (error) {
    console.error("\n❌ SUPABASE PROXY GET ERROR");
    console.error(error);
    console.error("=== END ERROR ===\n");
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : "";
    
    // Return HTML with error details visible on page
    return new NextResponse(
      `
        <html>
          <body style="background: #1a1a1a; color: #fff; font-family: monospace; padding: 20px;">
            <h2>🔴 Proxy Error</h2>
            <p><strong>Path:</strong> ${request.nextUrl.pathname}</p>
            <p><strong>Error:</strong> ${errorMessage}</p>
            <pre style="background: #000; padding: 10px; overflow: auto;">${errorStack}</pre>
          </body>
        </html>
      `,
      { status: 500, headers: { "content-type": "text/html" } }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const fullPath = request.nextUrl.pathname.replace("/api/supabase-proxy-endpoint", "") + request.nextUrl.search;
    const body = await request.text();

    console.log("\n╔════════════════════════════════════════════════════════════╗");
    console.log("║          SUPABASE PROXY POST REQUEST                       ║");
    console.log("╠════════════════════════════════════════════════════════════╣");
    console.log(`📍 Path: ${fullPath}`);
    console.log(`📦 Body size: ${body.length} bytes`);
    console.log(`🔑 Auth header: ${request.headers.get("authorization") ? "✓ Present" : "✗ Missing"}`);
    console.log("╚════════════════════════════════════════════════════════════╝\n");

    // Build headers, excluding hop-by-hop headers
    const headers: Record<string, string> = {};
    const excludeHeaders = ["host", "connection", "keep-alive", "transfer-encoding", "content-length"];
    
    for (const [key, value] of request.headers.entries()) {
      if (!excludeHeaders.includes(key.toLowerCase())) {
        headers[key] = value;
      }
    }

    const response = await proxyRequest(request.url, {
      method: "POST",
      headers,
      body,
      fullPath,
    });

    console.log("📤 Proxy POST - Successfully returning response\n");
    return response;
  } catch (error) {
    console.error("\n❌ SUPABASE PROXY POST ERROR");
    console.error(error);
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : "";
    
    return new NextResponse(
      `<html><body style="background: #1a1a1a; color: #fff; font-family: monospace; padding: 20px;"><h2>🔴 Proxy Error</h2><p><strong>Path:</strong> ${request.nextUrl.pathname}</p><p><strong>Error:</strong> ${errorMessage}</p><pre style="background: #000; padding: 10px; overflow: auto;">${errorStack}</pre></body></html>`,
      { status: 500, headers: { "content-type": "text/html" } }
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
