import { NextRequest, NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { requireRole } from "@/lib/role-middleware";

export async function GET(request: NextRequest) {
  try {
    // The kill-switch state is admin data; the public status check uses
    // /api/health. Server-verified session identity only.
    const auth = await requireRole("owner");
    if (!auth.ok) return auth.response;

    console.log("[API] Fetching server settings...");
    
    // Use admin client to bypass RLS
    const insforge = createInsForgeServiceClient();

    // Fetch all settings
    const { data: allData, error: fetchError } = await insforge.database
      .from("server_settings")
      .select("*");

    if (fetchError) {
      console.error("[API] Error fetching:", fetchError.message);
      throw new Error(fetchError.message);
    }

    console.log("[API] All rows:", allData);

    // If no data exists, create it
    if (!allData || allData.length === 0) {
      console.log("[API] No data found, inserting default...");
      const { error: insertError } = await insforge.database
        .from("server_settings")
        .insert({ key: "server_enabled", value: true, description: "Server status" });

      if (insertError) {
        console.error("[API] Error inserting default:", insertError.message);
        throw new Error(insertError.message);
      }

      return NextResponse.json({
        value: true,
        created: true,
      });
    }

    // Find the server_enabled row
    const serverSetting = allData.find(row => row.key === 'server_enabled');
    const offlineMessage = allData.find(row => row.key === 'server_offline_message');
    const rateLimitSetting = allData.find(row => row.key === 'rate_limit_enabled');
    
    if (!serverSetting) {
      console.error("[API] server_enabled key not found");
      return NextResponse.json(
        { error: "server_enabled setting not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      value: serverSetting.value,
      offlineMessage: offlineMessage?.value || "We're conducting scheduled maintenance. Please check back shortly.",
      rateLimitEnabled: rateLimitSetting?.value !== undefined ? rateLimitSetting.value : true,
      created: false,
    });
  } catch (error) {
    console.error("[API] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Owner-only: this endpoint controls the production kill switch, so it
    // MUST reject anyone without a verified owner session. (It previously had
    // no authorization at all.)
    const auth = await requireRole("owner");
    if (!auth.ok) return auth.response;

    const { value, offlineMessage, rateLimitEnabled } = await request.json();
    
    const DEFAULT_MESSAGE = "We're conducting scheduled maintenance. Please check back shortly.";
    const finalMessage = offlineMessage && offlineMessage.trim() ? offlineMessage : DEFAULT_MESSAGE;
    
    console.log("[API] Updating server settings - enabled:", value, "message:", finalMessage, "rateLimitEnabled:", rateLimitEnabled);

    // Use admin client to bypass RLS
    const insforge = createInsForgeServiceClient();

    const userEmail = auth.email;

    // Update server_enabled if provided
    if (value !== undefined) {
      const { error: updateError } = await insforge.database
        .from("server_settings")
        .update({
          value,
          updated_by: userEmail,
          updated_at: new Date().toISOString(),
        })
        .eq("key", "server_enabled");

      if (updateError) {
        console.error("[API] Error updating server_enabled:", updateError.message);
        throw new Error(updateError.message);
      }
    }

    // Update offline message if provided
    if (offlineMessage !== undefined) {
      const { error: messageError } = await insforge.database
        .from("server_settings")
        .update({
          value: finalMessage,
          updated_by: userEmail,
          updated_at: new Date().toISOString(),
        })
        .eq("key", "server_offline_message");

      if (messageError) {
        console.error("[API] Error updating offline message:", messageError.message);
        throw new Error(messageError.message);
      }
    }

    // Update rate_limit_enabled if provided
    if (rateLimitEnabled !== undefined) {
      const { error: rateLimitError } = await insforge.database
        .from("server_settings")
        .update({
          value: rateLimitEnabled,
          updated_by: userEmail,
          updated_at: new Date().toISOString(),
        })
        .eq("key", "rate_limit_enabled");

      if (rateLimitError) {
        console.error("[API] Error updating rate_limit_enabled:", rateLimitError.message);
        throw new Error(rateLimitError.message);
      }
    }

    console.log("[API] Update successful");

    return NextResponse.json({
      success: true,
      value,
      offlineMessage: finalMessage,
      rateLimitEnabled,
    });
  } catch (error) {
    console.error("[API] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal error";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
