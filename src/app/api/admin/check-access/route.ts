import { NextRequest, NextResponse } from "next/server";
import { getUserRole } from "@/lib/roles";

/**
 * Check if user has access to admin panel
 * Only owners can access the admin panel
 */
export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Invalid email provided" },
        { status: 400 }
      );
    }

    // Get user's role
    const userRole = await getUserRole(email);

    // Check if user is owner
    const isOwner = userRole === "owner";

    return NextResponse.json(
      {
        role: userRole,
        hasAccess: isOwner,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Admin Check-Access] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
