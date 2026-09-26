/**
 * Client-side helpers for the first-party identity cookie.
 *
 * The identity is minted by /api/auth/verify-otp after a successful email OTP
 * check and stored in an httpOnly cookie, so it survives full page loads on
 * every browser - including the deployed origin where third-party cookies are
 * blocked, which is what broke the previous OAuth-based sign-in.
 */

export interface AppAuthUser {
  email: string;
  fullName: string;
  photoUrl: string;
}

/** Reads the first-party identity cookie via the server route. Survives a full
 * page load and a hard refresh. Returns null when not signed in. */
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

/** Clears the identity cookie. The dashboard session cookie is dropped by
 * POST /api/auth/logout, which also purges every other auth cookie. */
export async function clearServerAuthSession(): Promise<void> {
  try {
    await fetch("/api/auth/session", { method: "DELETE", credentials: "same-origin" });
  } catch (error) {
    console.error("[AuthSession] Failed to clear server session:", error);
  }
}
