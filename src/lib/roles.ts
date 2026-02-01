import { createClient } from "@supabase/supabase-js";

// Type definitions
export type UserRole = "user" | "admin" | "owner";

export interface UserWithRole {
  id: string;
  email: string;
  role: UserRole;
  registration_number?: string;
  full_name?: string;
}

/**
 * Get user role from Supabase
 */
export async function getUserRole(email: string): Promise<UserRole> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from("users")
      .select("role")
      .eq("email", email)
      .single();

    if (error || !data) {
      console.warn(`[Role] User not found or error fetching role for ${email}:`, error);
      return "user"; // Default to user role
    }

    return (data.role as UserRole) || "user";
  } catch (error) {
    console.error("[Role] Error fetching user role:", error);
    return "user"; // Default to user role on error
  }
}

/**
 * Get full user info with role
 */
export async function getUserWithRole(email: string): Promise<UserWithRole | null> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from("users")
      .select("id, email, role")
      .eq("email", email)
      .single();

    if (error || !data) {
      console.warn(`[Role] User not found or error fetching user data for ${email}:`, error);
      return null;
    }
    return {
      id: data.id,
      email: data.email,
      role: (data.role as UserRole) || "user",
    };
  } catch (error) {
    console.error("[Role] Error fetching user data:", error);
    return null;
  }
}

/**
 * Update user role in database
 */
export async function updateUserRole(
  email: string,
  newRole: UserRole
): Promise<boolean> {
  try {
    if (!["user", "admin", "owner"].includes(newRole)) {
      console.error("[Role] Invalid role:", newRole);
      return false;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { error } = await supabase
      .from("users")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("email", email);

    if (error) {
      console.error("[Role] Error updating user role:", error);
      return false;
    }

    console.log(`[Role] Successfully updated role for ${email} to ${newRole}`);
    return true;
  } catch (error) {
    console.error("[Role] Error updating user role:", error);
    return false;
  }
}

/**
 * Check if user has a specific role or higher
 * Role hierarchy: owner > admin > user
 */
export function hasRole(userRole: UserRole, requiredRole: UserRole): boolean {
  const roleHierarchy: Record<UserRole, number> = {
    user: 1,
    admin: 2,
    owner: 3,
  };

  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}

/**
 * Get all users with a specific role
 */
export async function getUsersByRole(role: UserRole): Promise<UserWithRole[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from("user_logins")
      .select("id, email, role, registration_number, full_name")
      .eq("role", role)
      .eq("is_active", true);

    if (error) {
      console.error(`[Role] Error fetching users with role ${role}:`, error);
      return [];
    }

    return (data || []).map((user) => ({
      id: user.id,
      email: user.email,
      role: (user.role as UserRole) || "user",
      registration_number: user.registration_number,
      full_name: user.full_name,
    }));
  } catch (error) {
    console.error(`[Role] Error fetching users with role ${role}:`, error);
    return [];
  }
}

/**
 * Get role statistics
 */
export async function getRoleStats(): Promise<Record<UserRole, number>> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const stats: Record<UserRole, number> = {
      user: 0,
      admin: 0,
      owner: 0,
    };

    for (const role of Object.keys(stats) as UserRole[]) {
      const { count, error } = await supabase
        .from("user_logins")
        .select("id", { count: "exact" })
        .eq("role", role)
        .eq("is_active", true);

      if (!error && count !== null) {
        stats[role] = count;
      }
    }

    return stats;
  } catch (error) {
    console.error("[Role] Error fetching role statistics:", error);
    return { user: 0, admin: 0, owner: 0 };
  }
}
