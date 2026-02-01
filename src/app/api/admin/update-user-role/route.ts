import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { withRoleAuth } from "@/lib/role-middleware";
import { updateUserRole, type UserRole } from "@/lib/roles";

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
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: users, error } = await supabase
      .from("user_logins")
      .select("id, email, registration_number, full_name, role, login_count, last_login_at")
      .eq("is_active", true)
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
