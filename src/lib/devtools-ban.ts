/**
 * DevTools ban store.
 *
 * Replaces the in-process `Map` the route used to keep. That map lived in one
 * serverless instance's memory, so a ban applied on one Vercel lambda was
 * invisible to the next request that landed elsewhere, and every deploy wiped
 * the lot. Bans are rows in `devtools_bans` now.
 *
 * A ban is written with both identifiers - the IP the request arrived from and
 * the device fingerprint the client reported - and a lookup matches on either.
 * So switching from campus wifi to mobile data keeps the device banned, and a
 * different browser on the same connection stays banned by IP.
 *
 * Ten minutes is short on purpose. The device id is a fingerprint (see
 * src/lib/device-id.ts), and fingerprints collide - a lab full of identical
 * laptops can share one. IP is worse: a carrier NATs thousands of phones behind
 * a single address. A short window keeps the blast radius of a false match
 * small.
 */

import { createInsForgeServiceClient } from "@/lib/insforge/server";

export const BAN_DURATION_MS = 10 * 60 * 1000;

export interface BanStatus {
  banned: boolean;
  expiresAt: string | null;
  secondsRemaining: number;
  /** Which identifier matched - useful in the admin view and in logs. */
  matchedBy: "device" | "ip" | null;
}

export interface BanInput {
  deviceId?: string | null;
  ip?: string | null;
  userEmail?: string | null;
  userAgent?: string | null;
  platform?: string | null;
  detectionMethod?: string | null;
}

const NOT_BANNED: BanStatus = {
  banned: false,
  expiresAt: null,
  secondsRemaining: 0,
  matchedBy: null,
};

/**
 * PostgREST reads `or=(...)` as a comma-separated list, so a value containing a
 * comma or a paren would break out of its own filter. Identifiers are hex
 * digests and IP literals; anything outside that set is not one.
 */
function sanitizeIdentifier(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[^A-Za-z0-9.:_-]/g, "").slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}

export function getClientIP(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || null;
}

/**
 * Active ban for this device or IP, whichever expires later.
 */
export async function getBanStatus(
  deviceId?: string | null,
  ip?: string | null
): Promise<BanStatus> {
  const device = sanitizeIdentifier(deviceId);
  const address = sanitizeIdentifier(ip);

  if (!device && !address) return NOT_BANNED;

  try {
    const insforge = createInsForgeServiceClient();
    const now = new Date().toISOString();

    const filters: string[] = [];
    if (device) filters.push(`device_id.eq.${device}`);
    if (address) filters.push(`ip_address.eq.${address}`);

    const { data, error } = await insforge.database
      .from("devtools_bans")
      .select("device_id, ip_address, expires_at")
      .gt("expires_at", now)
      .or(filters.join(","))
      .order("expires_at", { ascending: false })
      .limit(1);

    if (error) {
      console.error("[DevTools Ban] Lookup error:", error);
      // Fail open: a database hiccup must not lock people out of the site.
      return NOT_BANNED;
    }

    const ban = data?.[0];
    if (!ban) return NOT_BANNED;

    const expiresAt = new Date(ban.expires_at);
    const secondsRemaining = Math.max(
      0,
      Math.ceil((expiresAt.getTime() - Date.now()) / 1000)
    );

    if (secondsRemaining === 0) return NOT_BANNED;

    return {
      banned: true,
      expiresAt: expiresAt.toISOString(),
      secondsRemaining,
      matchedBy: device && ban.device_id === device ? "device" : "ip",
    };
  } catch (error) {
    console.error("[DevTools Ban] Lookup failed:", error);
    return NOT_BANNED;
  }
}

/**
 * Write a 10-minute ban covering both the device and the IP it came from.
 * Returns the resulting status so the caller can hand the countdown straight
 * back to the client.
 */
export async function createBan(input: BanInput): Promise<BanStatus> {
  const device = sanitizeIdentifier(input.deviceId);
  const address = sanitizeIdentifier(input.ip);

  if (!device && !address) return NOT_BANNED;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + BAN_DURATION_MS);

  try {
    const insforge = createInsForgeServiceClient();

    const { error } = await insforge.database.from("devtools_bans").insert({
      device_id: device,
      ip_address: address,
      user_email: input.userEmail || null,
      user_agent: input.userAgent?.slice(0, 500) || null,
      platform: input.platform?.slice(0, 128) || null,
      reason: "devtools",
      detection_method: input.detectionMethod?.slice(0, 64) || null,
      banned_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    });

    if (error) {
      console.error("[DevTools Ban] Insert error:", error);
      return NOT_BANNED;
    }

    console.warn(
      `[DevTools Ban] device=${device ?? "-"} ip=${address ?? "-"} until=${expiresAt.toISOString()}`
    );

    // Housekeeping rides along with the write so the table does not grow
    // without bound. Expired rows carry no meaning once they lapse.
    void purgeExpiredBans();

    return {
      banned: true,
      expiresAt: expiresAt.toISOString(),
      secondsRemaining: Math.ceil(BAN_DURATION_MS / 1000),
      matchedBy: device ? "device" : "ip",
    };
  } catch (error) {
    console.error("[DevTools Ban] Insert failed:", error);
    return NOT_BANNED;
  }
}

/** Drop rows whose window has passed. Safe to call often. */
export async function purgeExpiredBans(): Promise<void> {
  try {
    const insforge = createInsForgeServiceClient();
    await insforge.database
      .from("devtools_bans")
      .delete()
      .lte("expires_at", new Date().toISOString());
  } catch (error) {
    console.error("[DevTools Ban] Purge failed:", error);
  }
}

/** Manual unban, for the owner tooling. */
export async function liftBans(
  deviceId?: string | null,
  ip?: string | null
): Promise<boolean> {
  const device = sanitizeIdentifier(deviceId);
  const address = sanitizeIdentifier(ip);

  if (!device && !address) return false;

  try {
    const insforge = createInsForgeServiceClient();

    if (device) {
      await insforge.database.from("devtools_bans").delete().eq("device_id", device);
    }
    if (address) {
      await insforge.database.from("devtools_bans").delete().eq("ip_address", address);
    }

    return true;
  } catch (error) {
    console.error("[DevTools Ban] Lift failed:", error);
    return false;
  }
}
