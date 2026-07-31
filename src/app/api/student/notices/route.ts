import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";

function decrypt(encryptedText: string, key: string): string {
  const parts = encryptedText.split(":");
  const iv = Buffer.from(parts[0], "hex");
  const encrypted = parts[1];
  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    Buffer.from(key.padEnd(32, "0").slice(0, 32)),
    iv
  );
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("gitamrepo_session")?.value;

    if (!sessionCookie) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";
    const sessionData = JSON.parse(decrypt(sessionCookie, encryptionKey));

    if (!sessionData.gapiSessionId || sessionData.expiresAt < Date.now()) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    // GAPI doesn't have a notices endpoint - return empty array
    const notices: { title: string; date: string; content: string; category: string }[] = [];

    return NextResponse.json({
      success: true,
      notices,
    });
  } catch (error) {
    console.error("[API] Error fetching notices:", error);
    return NextResponse.json(
      { error: "Failed to fetch notices" },
      { status: 500 }
    );
  }
}
