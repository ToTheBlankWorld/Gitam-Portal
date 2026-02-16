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
  try {
    const userEmail = request.headers.get("x-user-email");
    
    if (!userEmail) {
      return NextResponse.json(
        { error: "User email not provided" },
        { status: 401 }
      );
    }

    const { searched_reg_no, searched_name } = await request.json();

    if (!searched_reg_no) {
      return NextResponse.json(
        { error: "searched_reg_no is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Insert search history
    const { data, error } = await supabase
      .from("search_history")
      .insert({
        user_email: userEmail,
        searched_reg_no: searched_reg_no.toUpperCase(),
        searched_name: searched_name || null,
      });

    if (error) {
      console.error("[Search History] Error inserting:", error);
      return NextResponse.json(
        { error: "Failed to log search history" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Search logged successfully",
      },
      { status: 201 }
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
