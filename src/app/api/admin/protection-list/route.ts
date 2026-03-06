import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getUserRole } from "@/lib/roles";
import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * GET /api/admin/protection-list
 * Fetch all protected registrations
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userEmail = (session.email || session.userEmail || "").toLowerCase();
    
    if (!userEmail) {
      console.error("[Protection List API] No email in session");
      return NextResponse.json(
        { error: "User email not found in session" },
        { status: 401 }
      );
    }

    const userRole = await getUserRole(userEmail);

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
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userEmail = (session.email || session.userEmail || "").toLowerCase();
    
    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not found in session" },
        { status: 401 }
      );
    }

    const userRole = await getUserRole(userEmail);

    if (userRole !== "owner") {
      return NextResponse.json(
        { error: "Only owners can manage protection list" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { registration_number, protection_message } = body;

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

    // Add to protection list
    const { data, error } = await insforge.database
      .from("protection_list")
      .insert({
        registration_number,
        protection_message,
        protected_by: userData.id,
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
