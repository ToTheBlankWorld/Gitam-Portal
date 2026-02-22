// Supabase Edge Function for GITAM Student Mobile API - Batch Fetch (OPTIMIZED)
// Fetches all student data in parallel for faster dashboard loading
// Deploy with: supabase functions deploy gitam-batch

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const GITAM_API_BASE = "https://studentmobileapi.gitam.edu";
const FETCH_TIMEOUT = 10000; // 10 second timeout per request

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-student-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// All available endpoints
const ENDPOINTS = ["gettimetable", "getattendance", "getfees", "getprofile"];

// Connection pool to reuse HTTP connections
const requestCache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 60000; // 1 minute cache

// Timeout wrapper
async function fetchWithTimeout(url: string, options = {}, timeout = FETCH_TIMEOUT) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchEndpoint(endpoint: string, regdno: string, token: string) {
  try {
    const cacheKey = `${endpoint}:${regdno}`;
    
    // Check cache
    const cached = requestCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return { endpoint, success: true, data: cached.data, cached: true };
    }
    
    const url = `${GITAM_API_BASE}/${endpoint}?regdno=${regdno}`;
    const response = await fetchWithTimeout(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
        "Connection": "keep-alive",
      },
    });

    if (!response.ok) {
      return { endpoint, success: false, error: `HTTP ${response.status}`, cached: false };
    }

    const data = await response.json();
    
    // Cache successful response
    requestCache.set(cacheKey, { data, timestamp: Date.now() });
    
    return { endpoint, success: true, data, cached: false };
  } catch (error) {
    return { 
      endpoint, 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error",
      cached: false 
    };
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const regdno = url.searchParams.get("regdno");
    const endpointsParam = url.searchParams.get("endpoints"); // Optional: comma-separated list
    
    const token = req.headers.get("x-student-token") || Deno.env.get("GSTUDENT_TOKEN");

    if (!regdno) {
      return new Response(
        JSON.stringify({ error: "Missing 'regdno' parameter" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!token) {
      return new Response(
        JSON.stringify({ error: "Missing authentication token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine which endpoints to fetch
    const endpointsToFetch = endpointsParam 
      ? endpointsParam.split(",").filter(e => ENDPOINTS.includes(e.trim()))
      : ENDPOINTS;

    const startTime = Date.now();

    // OPTIMIZED: Fetch all endpoints in parallel with timeout protection
    const results = await Promise.race([
      Promise.all(
        endpointsToFetch.map(endpoint => fetchEndpoint(endpoint, regdno, token))
      ),
      new Promise<any[]>(resolve => 
        setTimeout(() => resolve([]), 8000) // Fallback timeout
      ),
    ]);

    const elapsed = Date.now() - startTime;

    // Build response object
    const response: Record<string, any> = {
      success: true,
      regdno,
      fetchedAt: new Date().toISOString(),
      elapsed: `${elapsed}ms`,
      cached: false,
    };

    for (const result of results) {
      if (result.success) {
        response[result.endpoint.replace("get", "")] = result.data;
        if (result.cached) response.cached = true;
      } else {
        response[result.endpoint.replace("get", "")] = { error: result.error };
      }
    }

    return new Response(
      JSON.stringify(response),
      { 
        status: 200, 
        headers: { 
          ...corsHeaders, 
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=60", // Cache for 1 minute
        } 
      }
    );

  } catch (error) {
    console.error("[GITAM Batch] Error:", error);
    return new Response(
      JSON.stringify({ 
        error: "Internal server error", 
        message: error instanceof Error ? error.message : "Unknown error"
      }),
      { 
        status: 500, 
        headers: { 
          ...corsHeaders, 
          "Content-Type": "application/json"
        } 
      }
    );
  }
});
