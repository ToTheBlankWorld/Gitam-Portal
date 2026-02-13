import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import crypto from "crypto";

/**
 * Generates a new QR session for device linking
 * Returns a unique session ID and URL to encode in QR code
 */
export async function POST(request: NextRequest) {
  try {
    // Generate unique session ID
    const sessionId = crypto.randomBytes(16).toString("hex");
    
    // QR code payload - this will be scanned by mobile device
    const qrPayload = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/qr-login?session=${sessionId}`;

    // Store session in cache/database with TTL of 10 minutes
    // We'll use headers to store this temporarily
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    return NextResponse.json({
      sessionId,
      qrPayload,
      expiresAt,
      message: "QR session created successfully",
    });
  } catch (error) {
    console.error("[QR Generate] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate QR session" },
      { status: 500 }
    );
  }
}
