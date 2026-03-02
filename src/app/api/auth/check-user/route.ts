import { NextRequest, NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    // Initialize InsForge admin client
    const insforge = createInsForgeServiceClient();

    // Check if user exists in users table
    console.log("[Check User] Checking if user exists:", email);
    
    const { data: existingUser, error: fetchError } = await insforge
      .database
      .from("users")
      .select("id, email, role, full_name, login_count")
      .eq("email", email)
      .single();

    if (fetchError && (fetchError.code === "PGRST116" || fetchError.message?.includes("no rows") || fetchError.message?.includes("0 rows"))) {
      console.log("[Check User] User does not exist:", email);
      return NextResponse.json({
        success: true,
        isReturningUser: false,
        email,
        role: "user",
        fullName: email.split("@")[0],
      });
    }

    if (fetchError) {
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
