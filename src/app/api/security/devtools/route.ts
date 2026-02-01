import { NextRequest, NextResponse } from "next/server";

const BLOCKED_IPS: Map<string, number> = new Map();
const BLOCK_DURATION = 5 * 60 * 1000; // 5 minutes

function getClientIP(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    request.headers.get("x-real-ip") ||
    request.ip ||
    "unknown"
  );
}

function isIPBlocked(ip: string): boolean {
  const blockTime = BLOCKED_IPS.get(ip);
  if (!blockTime) return false;
  
  if (Date.now() - blockTime > BLOCK_DURATION) {
    BLOCKED_IPS.delete(ip);
    return false;
  }
  
  return true;
}

function blockIP(ip: string) {
  BLOCKED_IPS.set(ip, Date.now());
}

export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    const { devtoolDetected } = await request.json();

    if (devtoolDetected) {
      console.warn(`[DevTools] Detection from IP: ${clientIP}`);
      
      blockIP(clientIP);
      
      return NextResponse.json({
        blocked: true,
        message: "DevTools detected. Your account has been signed out for security reasons.",
      });
    }

    return NextResponse.json({ blocked: false });
  } catch (error) {
    console.error("[DevTools API] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const clientIP = getClientIP(request);
  
  if (isIPBlocked(clientIP)) {
    return NextResponse.json(
      { blocked: true, message: "Your IP is temporarily blocked. Please try again in 5 minutes." },
      { status: 429 }
    );
  }

  return NextResponse.json({ blocked: false });
}
