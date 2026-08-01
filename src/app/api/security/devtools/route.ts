import { NextRequest, NextResponse } from "next/server";
import {
  BAN_DURATION_MS,
  createBan,
  getBanStatus,
  getClientIP,
} from "@/lib/devtools-ban";

// Bans live in the devtools_bans table rather than in module scope, so they
// survive a cold start and apply across every serverless instance.
export const dynamic = "force-dynamic";

const BAN_MINUTES = Math.round(BAN_DURATION_MS / 60000);

function banMessage(secondsRemaining: number): string {
  const minutes = Math.ceil(secondsRemaining / 60);
  return `Access from this device is paused for ${minutes} more minute${
    minutes === 1 ? "" : "s"
  }.`;
}

/**
 * Report a DevTools detection. Bans the reporting device and the IP it came
 * from for 10 minutes.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getClientIP(request.headers);
    const body = await request.json().catch(() => ({}));

    const { devtoolDetected, deviceId, platform, detectionMethod, userEmail } = body;

    if (!devtoolDetected) {
      return NextResponse.json({ blocked: false });
    }

    const status = await createBan({
      deviceId,
      ip,
      userEmail,
      platform,
      detectionMethod,
      userAgent: request.headers.get("user-agent"),
    });

    // An insert that failed still gets a truthful ban window back, so the
    // client shows the same notice either way.
    const secondsRemaining = status.banned
      ? status.secondsRemaining
      : Math.ceil(BAN_DURATION_MS / 1000);

    return NextResponse.json({
      blocked: true,
      banMinutes: BAN_MINUTES,
      expiresAt: status.expiresAt,
      secondsRemaining,
      message: `Developer tools were detected. Your session has been ended and access is paused for ${BAN_MINUTES} minutes.`,
    });
  } catch (error) {
    console.error("[DevTools API] POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Ban check. The device id arrives as a query parameter because this is a GET;
 * the IP comes from the request headers either way.
 */
export async function GET(request: NextRequest) {
  try {
    const ip = getClientIP(request.headers);
    const deviceId = request.nextUrl.searchParams.get("deviceId");

    const status = await getBanStatus(deviceId, ip);

    if (!status.banned) {
      return NextResponse.json({ blocked: false });
    }

    return NextResponse.json(
      {
        blocked: true,
        banMinutes: BAN_MINUTES,
        expiresAt: status.expiresAt,
        secondsRemaining: status.secondsRemaining,
        matchedBy: status.matchedBy,
        message: banMessage(status.secondsRemaining),
      },
      // 429 carries the retry window for anything reading the headers rather
      // than the body.
      { status: 429, headers: { "Retry-After": String(status.secondsRemaining) } }
    );
  } catch (error) {
    console.error("[DevTools API] GET error:", error);
    return NextResponse.json({ blocked: false });
  }
}
