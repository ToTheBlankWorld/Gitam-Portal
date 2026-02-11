import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check server status
    const { data, error } = await supabase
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
