import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET: Retrieve search history for the current user (last 3 days)
 * This endpoint also automatically cleans up records older than 3 days
 */
export async function GET(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");
    
    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 401 }
      );
    }

    const supabase = await createClient();

    // Get search history from last 3 days
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const { data: searchHistory, error: fetchError } = await supabase
      .from("search_history")
      .select("*")
      .eq("user_email", userEmail)
      .gte("created_at", threeDaysAgo.toISOString())
      .order("created_at", { ascending: false });

    if (fetchError) {
      console.error("[Search History] Error fetching:", fetchError);
      return NextResponse.json(
        { error: "Failed to fetch search history" },
        { status: 500 }
      );
    }

    // Cleanup: Delete records older than 3 days
    const { error: deleteError } = await supabase
      .from("search_history")
      .delete()
      .lt("created_at", threeDaysAgo.toISOString());

    if (deleteError) {
      console.error("[Search History] Error cleaning up old records:", deleteError);
      // Don't fail the request if cleanup fails
    }

    return NextResponse.json(
      {
        success: true,
        searchHistory: searchHistory || [],
        count: searchHistory?.length || 0,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Search History] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST: Log a search query
 * Body: { searched_reg_no, searched_name? }
 */
export async function POST(request: NextRequest) {
  const startTime = new Date().toISOString();
  console.log(`\n========================================`);
  console.log(`[Search History POST] START - ${startTime}`);
  
  try {
    const userEmail = request.headers.get("x-user-email");
    console.log(`[Search History POST] User Email: ${userEmail}`);
    
    if (!userEmail) {
      console.error("[Search History POST] ERROR: No user email provided");
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 401 }
      );
    }

    const { searched_reg_no, searched_name } = await request.json();
    console.log(`[Search History POST] Search Query: ${searched_reg_no}`);

    if (!searched_reg_no) {
      console.error("[Search History POST] ERROR: No registration number provided");
      return NextResponse.json(
        { error: "searched_reg_no is required" },
        { status: 400 }
      );
    }

    console.log(`[Search History POST] Processing search for ${userEmail}: ${searched_reg_no}`);

    const supabase = await createClient();

    // Insert search history
    console.log(`[Search History POST] Inserting into search_history table...`);
    const { data, error } = await supabase
      .from("search_history")
      .insert({
        user_email: userEmail,
        searched_reg_no: searched_reg_no.toUpperCase(),
        searched_name: searched_name || null,
      });

    if (error) {
      console.error("[Search History POST] ERROR inserting to search_history:", error);
      console.error("[Search History POST] Error code:", error.code);
      console.error("[Search History POST] Error message:", error.message);
      return NextResponse.json(
        { error: "Failed to log search history" },
        { status: 500 }
      );
    }

    console.log(`[Search History POST] ✅ Search logged successfully`);
    console.log(`[Search History POST] END - ${new Date().toISOString()}`);
    console.log(`========================================\n`);

    return NextResponse.json(
      {
        success: true,
        message: "Search logged successfully",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Search History POST] ❌ UNEXPECTED ERROR:", error);
    console.error("[Search History POST] Error type:", typeof error);
    console.error("[Search History POST] Error stack:", error instanceof Error ? error.stack : 'N/A');
    console.log(`========================================\n`);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Clear all search history for the user
 */
export async function DELETE(request: NextRequest) {
  try {
    const userEmail = request.headers.get("x-user-email");
    
    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 401 }
      );
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from("search_history")
      .delete()
      .eq("user_email", userEmail);

    if (error) {
      console.error("[Search History] Error deleting:", error);
      return NextResponse.json(
        { error: "Failed to clear search history" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Search history cleared",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Search History] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
