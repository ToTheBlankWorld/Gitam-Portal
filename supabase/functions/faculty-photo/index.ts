import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const empId = url.searchParams.get("empid");

    if (!empId) {
      return new Response(
        JSON.stringify({ error: "Employee ID required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[faculty-photo] Fetching photo for empid: ${empId}`);

    // GITAM server requires cookie for detection - include it in the URL and headers
    const photoUrl = `https://gstaff.gitam.edu/img1.aspx?empid=${empId}&AspxAutoDetectCookieSupport=1`;

    try {
      const response = await fetch(photoUrl, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          "Cookie": "AspxAutoDetectCookieSupport=1",
        },
      });

      console.log(`[faculty-photo] Response status: ${response.status}`);

      if (!response.ok) {
        console.log(`[faculty-photo] Response not OK, status: ${response.status}`);
        return new Response(
          JSON.stringify({ error: "Failed to fetch photo", status: response.status }),
          { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const contentType = response.headers.get("content-type") || "image/jpeg";
      console.log(`[faculty-photo] Content-Type: ${contentType}`);
      
      const imageBuffer = await response.arrayBuffer();
      console.log(`[faculty-photo] Image size: ${imageBuffer.byteLength} bytes`);

      return new Response(imageBuffer, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=604800", // Cache for 7 days
        },
      });
    } catch (fetchError) {
      console.error(`[faculty-photo] Fetch error:`, fetchError);
      return new Response(
        JSON.stringify({ error: "Failed to fetch from GITAM server", details: String(fetchError) }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (error) {
    console.error("[faculty-photo] Error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
