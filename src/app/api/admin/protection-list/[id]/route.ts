import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getUserRole } from "@/lib/roles";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Helper to get authenticated email from session or headers
 */
async function getAuthenticatedEmail(request: NextRequest): Promise<string | null> {
  // First try session (for users who went through G-Student flow)
  const session = await getSession();
  if (session) {
    const email = (session.email || session.userEmail || "").toLowerCase();
    if (email) return email;
  }
  
  // Fallback to x-user-email header (for owners who went directly to admin)
  const headerEmail = request.headers.get("x-user-email");
  if (headerEmail) {
    return headerEmail.toLowerCase();
  }
  
  return null;
}

/**
 * PATCH /api/admin/protection-list/[id]
 * Update a protection entry (message and/or registration_number)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userEmail = await getAuthenticatedEmail(request);
    if (!userEmail) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userRole = await getUserRole(userEmail);

    if (userRole !== "owner") {
      return NextResponse.json(
        { error: "Only owners can manage protection list" },
        { status: 403 }
      );
    }

    // Handle params properly for dynamic routes
    const { id } = await Promise.resolve(params);

    if (!id || id.trim() === "") {
      console.error("[Protection List API] PATCH: Missing or empty ID");
      return NextResponse.json(
        { error: "Missing protection ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { protection_message, registration_number, owner_email } = body;

    // At least one field should be updated
    if (
      (!protection_message || !protection_message.trim()) &&
      (!registration_number || !registration_number.trim()) &&
      owner_email === undefined
    ) {
      return NextResponse.json(
        { error: "At least one field (message, registration_number, or owner_email) is required" },
        { status: 400 }
      );
    }

    const insforge = createInsForgeServiceClient();

    // Build update object with only provided fields
    const updateData: any = {};
    if (protection_message && protection_message.trim()) {
      updateData.protection_message = protection_message;
    }
    if (registration_number && registration_number.trim()) {
      updateData.registration_number = registration_number;
    }
    if (owner_email !== undefined) {
      updateData.owner_email = owner_email ? owner_email.toLowerCase() : null;
    }

    console.log(`[Protection List API] PATCH ${id}:`, updateData);

    // Update protection entry
    const { error } = await insforge.database
      .from("protection_list")
      .update(updateData)
      .eq("id", id);

    if (error) {
      console.error("[Protection List API] PATCH database error:", error);
      throw error;
    }

    console.log(`[Protection List API] Successfully updated protection ${id}`);

    return NextResponse.json(
      { message: "Protection updated successfully", success: true },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("[Protection List API] PATCH error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update protection", code: error.code },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/protection-list/[id]
 * Remove a registration from the protection list
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userEmail = await getAuthenticatedEmail(request);
    if (!userEmail) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userRole = await getUserRole(userEmail);

    if (userRole !== "owner") {
      return NextResponse.json(
        { error: "Only owners can manage protection list" },
        { status: 403 }
      );
    }

    // Handle params properly for dynamic routes (Next.js 16+)
    const { id } = await Promise.resolve(params);

    if (!id || id.trim() === "") {
      console.error("[Protection List API] DELETE: Missing or empty ID");
      return NextResponse.json(
        { error: "Missing protection ID" },
        { status: 400 }
      );
    }

    console.log(`[Protection List API] Deleting protection ${id}`);

    const insforge = createInsForgeServiceClient();

    // Delete from protection list
    const { error } = await insforge.database
      .from("protection_list")
      .delete()
      .eq("id", id);

    if (error) {
      console.error(`[Protection List API] DELETE error for ${id}:`, error);
      throw error;
    }

    console.log(`[Protection List API] Successfully deleted protection ${id}`);

    return NextResponse.json(
      { message: "Protection removed successfully", success: true },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("[Protection List API] DELETE error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to remove protection", code: error.code },
      { status: 500 }
    );
  }
}
