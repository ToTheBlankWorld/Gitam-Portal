import { NextRequest, NextResponse } from "next/server";
import { withRoleAuth } from "@/lib/role-middleware";
import { updateUserRole, type UserRole } from "@/lib/roles";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Admin API endpoint to update user roles
 * Only users with 'admin' or 'owner' role can use this
 * 
 * POST /api/admin/update-user-role
 * Body: { targetEmail: string, newRole: 'user' | 'admin' | 'owner' }
 */
export const POST = withRoleAuth("admin", async (request, context, userInfo) => {
  try {
    const body = await request.json();
    const { targetEmail, newRole } = body;

    if (!targetEmail || !newRole) {
      return NextResponse.json(
        { error: "targetEmail and newRole are required" },
        { status: 400 }
      );
    }

    if (!["user", "admin", "owner"].includes(newRole)) {
      return NextResponse.json(
        { error: "Invalid role. Must be 'user', 'admin', or 'owner'" },
        { status: 400 }
      );
    }

    // Only owners can assign 'owner' role
    if (newRole === "owner" && userInfo.role !== "owner") {
      return NextResponse.json(
        { error: "Only owners can assign the owner role" },
        { status: 403 }
      );
    }

    // Update the user's role
    const success = await updateUserRole(targetEmail, newRole as UserRole);

    if (!success) {
      return NextResponse.json(
        { error: "Failed to update user role" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `User role updated to ${newRole}`,
      targetEmail,
      newRole,
      updatedBy: userInfo.email,
    });
  } catch (error) {
    console.error("[Admin API] Error updating user role:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
});

/**
 * GET endpoint to list all users (admin/owner only)
 */
export const GET = withRoleAuth("admin", async (request, context, userInfo) => {
  try {
    // Columns must match the real users table (the old query referenced
    // is_active / last_login_at from a schema this project never had).
    const insforge = createInsForgeServiceClient();

    const { data: users, error } = await insforge.database
      .from("users")
      .select("id, email, full_name, role, login_count, last_login, is_banned, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      users,
      requestedBy: userInfo.email,
    });
  } catch (error) {
    console.error("[Admin API] Error fetching users:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
});
