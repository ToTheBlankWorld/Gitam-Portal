import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    // Initialize Supabase admin client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if user exists in users table
    console.log("[Check User] Checking if user exists:", email);
    
    const { data: existingUser, error: fetchError } = await supabase
      .from("users")
      .select("id, email, role, full_name, login_count")
      .eq("email", email)
      .single();

    if (fetchError && fetchError.code !== "PGRST116") {
      console.error("[Check User] Error fetching user:", fetchError);
      return NextResponse.json(
        { error: "Database error" },
        { status: 500 }
      );
    }

    const isReturningUser = !!existingUser;
    console.log("[Check User] User exists:", isReturningUser);

    return NextResponse.json({
      success: true,
      isReturningUser,
      email,
      role: existingUser?.role || "user", // Return user role from users table
      fullName: existingUser?.full_name || email.split("@")[0],
    });
  } catch (error) {
    console.error("[Check User] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
