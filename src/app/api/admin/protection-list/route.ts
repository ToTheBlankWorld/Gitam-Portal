import { NextRequest, NextResponse } from "next/server";
import { getSessionEmail } from "@/lib/role-middleware";
import { getUserRole } from "@/lib/roles";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Identity comes from the encrypted session cookie ONLY. The old fallback to
 * the client-sent x-user-email header let anyone claim any email, so it is
 * gone - the header is never trusted for authorization.
 */
async function getAuthenticatedEmail(): Promise<string | null> {
  return getSessionEmail();
}

/**
 * GET /api/admin/protection-list
 * Fetch all protected registrations
 */
export async function GET(request: NextRequest) {
  try {
    console.log("[Protection List API] GET request received");
    
    const userEmail = await getAuthenticatedEmail();
    console.log("[Protection List API] User email:", userEmail);
    
    if (!userEmail) {
      console.log("[Protection List API] No authentication found - returning 401");
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userRole = await getUserRole(userEmail);
    console.log("[Protection List API] User role:", userRole);

    if (userRole !== "owner") {
      return NextResponse.json(
        { error: "Only owners can access this" },
        { status: 403 }
      );
    }

    const insforge = createInsForgeServiceClient();
    const { data, error } = await insforge.database
      .from("protection_list")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[Protection List API] Database error:", error);
      throw error;
    }

    console.log("[Protection List API] Returning", data?.length || 0, "entries");
    return NextResponse.json({ data: data || [] });
  } catch (error: any) {
    console.error("[Protection List API] GET error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch protection list" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/protection-list
 * Add a registration to the protection list
 */
export async function POST(request: NextRequest) {
  try {
    const userEmail = await getAuthenticatedEmail();
    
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

    const body = await request.json();
    const { registration_number, protection_message, owner_email } = body;

    if (!registration_number || !protection_message) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const insforge = createInsForgeServiceClient();

    // Get the owner's user ID
    const { data: userData, error: userError } = await insforge.database
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single();

    if (userError || !userData) {
      console.error("[Protection List API] Failed to get user ID:", userError);
      throw new Error("Failed to get user ID");
    }

    // Add to protection list (owner_email allows user to see their own protected data)
    const { data, error } = await insforge.database
      .from("protection_list")
      .insert({
        registration_number,
        protection_message,
        protected_by: userData.id,
        owner_email: owner_email ? owner_email.toLowerCase() : null,
      })
      .select()
      .single();

    if (error) {
      console.error("[Protection List API] Insert error:", error);
      if (error.message?.includes("duplicate")) {
        throw new Error(
          "This registration number is already protected"
        );
      }
      throw error;
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (error: any) {
    console.error("[Protection List API] POST error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add protection" },
      { status: 500 }
    );
  }
}
