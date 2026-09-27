import { cookies } from "next/headers";
import crypto from "crypto";
import { gapiLogin } from "./gitam/gapi";

function encrypt(text: string, key: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(
    "aes-256-cbc",
    Buffer.from(key.padEnd(32, "0").slice(0, 32)),
    iv
  );
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return iv.toString("hex") + ":" + encrypted;
}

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

/**
 * AES-CBC helpers shared with the auth routes, so cookie values are encrypted
 * the same way everywhere instead of each route carrying its own copy.
 */
export function encryptCookieValue(text: string): string {
  return encrypt(text, process.env.SESSION_SECRET || "default-key-change-this");
}

export function decryptCookieValue(encryptedText: string): string {
  return decrypt(encryptedText, process.env.SESSION_SECRET || "default-key-change-this");
}

export interface SessionData {
  userId: string;
  studentId: string;
  studentName: string;
  userEmail?: string;
  email?: string;
  role?: string;
  gapiSessionId?: string;
  credentials?: string;
  /** Epoch ms when the session was minted. Optional so pre-24h sessions
   * created before this field existed still parse. */
  issuedAt?: number;
  expiresAt: number;
}

/** Every auth cookie this app owns is prefixed with this. */
const AUTH_PREFIX = "gitamrepo_";
const AUTH_SUFFIXES = ["_session", "_user", "_email"];

/**
 * Drops auth-shaped cookies left behind by an earlier name for this app.
 * Matching on shape rather than on a hard-coded old name means a future rename
 * cleans itself up too, and unrelated cookies (CSRF tokens, third-party) are
 * left alone. Browsers keep replaying stale cookies until they expire, so
 * without this they show up in traffic long after the code stopped setting them.
 */
export async function purgeLegacyAuthCookies(): Promise<string[]> {
  const cookieStore = await cookies();
  const removed: string[] = [];

  for (const cookie of cookieStore.getAll()) {
    const isAuthShaped = AUTH_SUFFIXES.some((suffix) => cookie.name.endsWith(suffix));
    if (isAuthShaped && !cookie.name.startsWith(AUTH_PREFIX)) {
      cookieStore.delete(cookie.name);
      removed.push(cookie.name);
    }
  }

  return removed;
}

export async function getSession(): Promise<SessionData | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("gitamrepo_session")?.value;

  if (!sessionCookie) {
    return null;
  }

  try {
    const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";
    const sessionData = JSON.parse(decrypt(sessionCookie, encryptionKey)) as SessionData;

    if (sessionData.expiresAt < Date.now()) {
      return null;
    }

    return sessionData;
  } catch {
    return null;
  }
}

/**
 * Email from the OTP identity cookie (`gitamrepo_auth`), or null.
 *
 * Owners reach the admin panel straight from the choice page — before, and
 * without ever completing, the registration-number step — so the only cookie
 * proving their identity there is the one minted by verify-otp. The admin
 * gate accepts either this or the dashboard session as proof of a verified
 * Gitam identity; the role itself is always re-read from the database.
 */
export async function getIdentityEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get("gitamrepo_auth")?.value;
  if (!raw) {
    return null;
  }

  try {
    const payload = JSON.parse(decryptCookieValue(raw)) as {
      email?: string;
      expiresAt?: number;
    };
    if (!payload.email || (payload.expiresAt ?? 0) < Date.now()) {
      return null;
    }
    return payload.email.toLowerCase().trim();
  } catch {
    return null;
  }
}

export function getCredentials(session: SessionData): { username: string; password: string } | null {
  if (!session.credentials) {
    return null;
  }

  try {
    // Credentials are stored as JSON (whole cookie is encrypted)
    return JSON.parse(session.credentials);
  } catch {
    return null;
  }
}

export async function updateSessionId(session: SessionData, newSessionId: string): Promise<void> {
  const cookieStore = await cookies();
  const encryptionKey = process.env.SESSION_SECRET || "default-key-change-this";

  const updatedSession = {
    ...session,
    gapiSessionId: newSessionId,
  };

  cookieStore.set("gitamrepo_session", encrypt(JSON.stringify(updatedSession), encryptionKey), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 24 * 60 * 60,
    path: "/",
  });
}

// In-memory cache disabled - GAPI sessions expire almost instantly
// const sessionCache = new Map<string, { sessionId: string; timestamp: number }>();
// const SESSION_CACHE_TTL = 30000; // 30 seconds

// Get a fresh session - always get from GAPI (sessions expire instantly)
export async function getFreshGapiSession(
  session: SessionData
): Promise<{ sessionId: string; needsUpdate: boolean }> {
  const credentials = getCredentials(session);
  
  if (!credentials) {
    console.log("[Session] No credentials found, using stored session");
    // Fallback to stored session if no credentials
    if (!session.gapiSessionId) {
      throw new Error("No credentials and no stored GAPI session ID available");
    }
    return { sessionId: session.gapiSessionId, needsUpdate: false };
  }

  // Always get a fresh session from GAPI
  console.log("[Session] Getting fresh GAPI session...");
  const loginResult = await gapiLogin(credentials.username, credentials.password);
  
  if (loginResult.success && loginResult.session_id) {
    console.log(`[Session] Got fresh session: ${loginResult.session_id.substring(0, 10)}...`);
    return { sessionId: loginResult.session_id, needsUpdate: true };
  }

  console.log("[Session] Login failed, using stored session");
  // Fallback to stored session
  if (!session.gapiSessionId) {
    throw new Error("Login failed and no stored GAPI session ID available");
  }
  return { sessionId: session.gapiSessionId, needsUpdate: false };
}

// Call this when a GAPI request fails with 401 to get a new session
export async function refreshGapiSession(
  session: SessionData
): Promise<string | null> {
  const credentials = getCredentials(session);
  
  if (!credentials) {
    return null;
  }

  console.log("[Session] Re-authenticating due to expired session...");
  const loginResult = await gapiLogin(credentials.username, credentials.password);
  
  if (loginResult.success && loginResult.session_id) {
    console.log(`[Session] Got new session from refresh: ${loginResult.session_id.substring(0, 10)}...`);
    return loginResult.session_id;
  }

  console.log("[Session] Refresh login failed");
  return null;
}
