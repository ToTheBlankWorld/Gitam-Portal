import { NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

export async function GET() {
  try {
    const insforge = createInsForgeServiceClient();

    // Check server status
    const { data, error } = await insforge.database
      .from("server_settings")
      .select("value")
      .eq("key", "server_enabled")
      .single();

    if (error) {
      return NextResponse.json(
        { status: "error", message: "Failed to check server status" },
        { status: 500 }
      );
    }

    // Convert string 'true'/'false' to boolean
    let isEnabled = true;
    if (data?.value !== null && data?.value !== undefined) {
      const value = data.value;
      isEnabled = value === true || value === 'true';
    }

    return NextResponse.json(
      { status: isEnabled ? "online" : "offline", enabled: isEnabled },
      { status: 200 }
    );
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      { status: "error", message: "Internal server error" },
      { status: 500 }
    );
  }
}
