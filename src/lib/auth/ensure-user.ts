import { createInsForgeServiceClient } from "@/lib/insforge/server";

/**
 * Resolve-or-create a Gitam-LoL user by normalized email.
 *
 * Shared by the OTP verification route and the registration-number callback so
 * both entry points manage the users table identically. Roles, ban state and
 * all existing account metadata are owned by the database - a newly created
 * user always receives the default "user" role, and no code path here can
 * elevate privileges.
 */

export interface EnsuredUser {
  role: string;
  isBanned: boolean;
  fullName: string | null;
  isNewUser: boolean;
}

export async function ensureGitamUser(
  email: string,
  fallbackFullName: string | null
): Promise<EnsuredUser> {
  const insforge = createInsForgeServiceClient();

  const { data: userRecord, error: fetchError } = await insforge.database
    .from("users")
    .select("id, email, role, is_banned, full_name, login_count, first_login")
    .eq("email", email)
    .single();

  if (userRecord) {
    const updateData: Record<string, unknown> = {
      last_login: new Date().toISOString(),
      login_count: (userRecord.login_count || 0) + 1,
    };

    if (!userRecord.first_login) {
      updateData.first_login = new Date().toISOString();
    }

    const { error: updateError } = await insforge.database
      .from("users")
      .update(updateData)
      .eq("email", email);

    if (updateError) {
      console.error("[User] Error updating login stats:", updateError.message);
    }

    return {
      role: userRecord.role || "user",
      isBanned: userRecord.is_banned || false,
      fullName: userRecord.full_name || fallbackFullName,
      isNewUser: false,
    };
  }

  if (fetchError && !fetchError.message?.includes("no rows")) {
    console.error("[User] Error fetching user from users table:", fetchError.message);
  }

  const { data: newUser, error: insertError } = await insforge.database
    .from("users")
    .insert([
      {
        email,
        full_name: fallbackFullName || null,
        role: "user",
        is_banned: false,
        first_login: new Date().toISOString(),
        last_login: new Date().toISOString(),
        login_count: 1,
      },
    ])
    .select("id, email, role, is_banned, first_login, last_login, login_count, full_name")
    .single();

  if (insertError) {
    // The email column is UNIQUE, so a concurrent signup can lose the race.
    // Re-read instead of failing the login - the row exists by now either way.
    console.error("[User] Error creating user:", insertError.message);
    const { data: racedRecord } = await insforge.database
      .from("users")
      .select("id, email, role, is_banned, full_name")
      .eq("email", email)
      .single();

    if (racedRecord) {
      return {
        role: racedRecord.role || "user",
        isBanned: racedRecord.is_banned || false,
        fullName: racedRecord.full_name || fallbackFullName,
        isNewUser: false,
      };
    }

    // Mirror the historical callback behavior: on a database failure the user
    // gets the default role rather than a failed login, and the row can be
    // reconciled on the next login.
    return { role: "user", isBanned: false, fullName: fallbackFullName, isNewUser: false };
  }

  console.log("[User] New user created:", email);
  return {
    role: newUser?.role || "user",
    isBanned: newUser?.is_banned || false,
    fullName: newUser?.full_name || fallbackFullName,
    isNewUser: true,
  };
}
