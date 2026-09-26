import { NextRequest, NextResponse } from "next/server";
import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { withRoleAuth } from "@/lib/role-middleware";

/**
 * Admin API endpoint to get all users
 * Only users with 'owner' role can use this
 * 
 * GET /api/admin/users
 */
export const GET = withRoleAuth("owner", async (request, context, userInfo) => {
  try {
    const insforge = createInsForgeServiceClient();

    // Fetch all users
    const { data: users, error } = await insforge.database
      .from("users")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[Users List] Error fetching users:", error);
      return NextResponse.json(
        { error: "Failed to fetch users" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      users: users || [],
      count: (users || []).length,
    });
  } catch (error) {
    console.error("[Users List] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
});

/**
 * Update user status (role or ban)
 * Only users with 'owner' role can use this
 * 
 * PATCH /api/admin/users
 * Body: { email: string, role?: 'user' | 'admin' | 'owner', is_banned?: boolean }
 */
export const PATCH = withRoleAuth("owner", async (request, context, userInfo) => {
  try {
    const body = await request.json();
    const { email, role, is_banned } = body;

    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const insforge = createInsForgeServiceClient();

    // Build update object
    const updateData: any = {};
    if (role) {
      if (!["user", "admin", "owner"].includes(role)) {
        return NextResponse.json(
          { error: "Invalid role" },
          { status: 400 }
        );
      }
      updateData.role = role;
    }
    if (is_banned !== undefined) {
      updateData.is_banned = is_banned;
    }
    updateData.updated_at = new Date().toISOString();

    // Update user
    const { data, error } = await insforge.database
      .from("users")
      .update(updateData)
      .eq("email", email)
      .select();

    if (error) {
      console.error("[Update User] Error:", error);
      return NextResponse.json(
        { error: "Failed to update user" },
        { status: 500 }
      );
    }

    // A no-match update used to report success - surface it as 404 instead
    // so the admin UI does not claim a change that never happened.
    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: data[0],
    });
  } catch (error) {
    console.error("[Update User] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
});
