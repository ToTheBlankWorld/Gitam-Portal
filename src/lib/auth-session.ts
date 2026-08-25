import type { createInsForgeClient } from "@/lib/insforge/client";

/**
 * Client-side helpers for the first-party auth mirror in /api/auth/session.
 *
 * The InsForge SDK holds its access token in memory and relies on a refresh
 * cookie set on the InsForge domain. From a deployed origin that cookie is
 * third-party and gets blocked (Safari always, Chrome increasingly), so every
 * fresh page load looked signed out in production. Pages ask these helpers
 * instead of trusting localStorage.
 */

export interface AppAuthUser {
  email: string;
  fullName: string;
  photoUrl: string;
}

type InsForgeClient = ReturnType<typeof createInsForgeClient>;

/** Reads the first-party cookie. Survives a full page load and a hard refresh. */
export async function fetchServerAuthUser(): Promise<AppAuthUser | null> {
  try {
    const response = await fetch("/api/auth/session", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
    });

    if (!response.ok) return null;

    const data = await response.json();
    return data?.user?.email ? (data.user as AppAuthUser) : null;
  } catch (error) {
    console.error("[AuthSession] Failed to read server session:", error);
    return null;
  }
}

/** Mirrors a live InsForge access token into the first-party cookie. */
export async function persistServerAuthSession(
  accessToken: string
): Promise<AppAuthUser | null> {
  try {
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ accessToken }),
    });

    if (!response.ok) {
      console.warn("[AuthSession] Server rejected the access token:", response.status);
      return null;
    }

    const data = await response.json();
    return (data?.user as AppAuthUser) ?? null;
  } catch (error) {
    console.error("[AuthSession] Failed to persist server session:", error);
    return null;
  }
}

export async function clearServerAuthSession(): Promise<void> {
  try {
    await fetch("/api/auth/session", { method: "DELETE", credentials: "same-origin" });
  } catch (error) {
    console.error("[AuthSession] Failed to clear server session:", error);
  }
}

/**
 * Single answer to "who is signed in?".
 *
 * InsForge first - it is authoritative and, when it answers, its token is
 * mirrored so the next page load does not have to ask again. The first-party
 * cookie is the fallback for exactly the case that broke production: the SDK
 * has no in-memory token and cannot refresh because its cookie was blocked.
 */
export async function resolveAuthUser(
  insforge: InsForgeClient,
  options: { attempts?: number; delayMs?: number } = {}
): Promise<AppAuthUser | null> {
  const attempts = options.attempts ?? 2;
  const delayMs = options.delayMs ?? 300;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const { data } = await insforge.auth.getCurrentSession();
      const session = data?.session;

      if (session?.user?.email) {
        const user: AppAuthUser = {
          email: session.user.email,
          fullName: session.user.profile?.name || session.user.email.split("@")[0],
          photoUrl: session.user.profile?.avatar_url || "",
        };

        if (session.accessToken) {
          // Refresh the mirror while we hold a valid token.
          void persistServerAuthSession(session.accessToken);
        }

        return user;
      }
    } catch (error) {
      console.error("[AuthSession] InsForge session lookup failed:", error);
    }

    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return fetchServerAuthUser();
}
