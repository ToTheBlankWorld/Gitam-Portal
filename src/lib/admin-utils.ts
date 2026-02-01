import { createClient } from "@supabase/supabase-js";
import { UserRole } from "@/lib/roles";

/**
 * Admin utilities for managing users and roles
 */

/**
 * Get detailed user information for admin panel
 */
export async function getAdminUsersList() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from("user_logins")
      .select(`
        id,
        email,
        registration_number,
        full_name,
        role,
        login_count,
        last_login_at,
        is_active,
        created_at
      `)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[Admin] Error fetching users:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("[Admin] Error in getAdminUsersList:", error);
    return [];
  }
}

/**
 * Deactivate a user account
 */
export async function deactivateUser(email: string): Promise<boolean> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { error } = await supabase
      .from("user_logins")
      .update({
        is_active: false,
        updated_at: new Date().toISOString(),
      })
      .eq("email", email);

    if (error) {
      console.error("[Admin] Error deactivating user:", error);
      return false;
    }

    console.log(`[Admin] User ${email} deactivated`);
    return true;
  } catch (error) {
    console.error("[Admin] Error in deactivateUser:", error);
    return false;
  }
}

/**
 * Reactivate a deactivated user account
 */
export async function reactivateUser(email: string): Promise<boolean> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { error } = await supabase
      .from("user_logins")
      .update({
        is_active: true,
        updated_at: new Date().toISOString(),
      })
      .eq("email", email);

    if (error) {
      console.error("[Admin] Error reactivating user:", error);
      return false;
    }

    console.log(`[Admin] User ${email} reactivated`);
    return true;
  } catch (error) {
    console.error("[Admin] Error in reactivateUser:", error);
    return false;
  }
}

/**
 * Get role distribution statistics
 */
export async function getRoleDistribution() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from("user_logins")
      .select("role")
      .eq("is_active", true);

    if (error) {
      console.error("[Admin] Error fetching role distribution:", error);
      return { user: 0, admin: 0, owner: 0 };
    }

    const distribution = {
      user: 0,
      admin: 0,
      owner: 0,
    };

    (data || []).forEach((record: any) => {
      if (record.role in distribution) {
        distribution[record.role as UserRole]++;
      }
    });

    return distribution;
  } catch (error) {
    console.error("[Admin] Error in getRoleDistribution:", error);
    return { user: 0, admin: 0, owner: 0 };
  }
}

/**
 * Get users by role with pagination
 */
export async function getUsersByRoleWithPagination(
  role: UserRole,
  page: number = 1,
  limit: number = 20
) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const offset = (page - 1) * limit;

    const { data, error, count } = await supabase
      .from("user_logins")
      .select(
        `
        id,
        email,
        registration_number,
        full_name,
        role,
        login_count,
        last_login_at,
        created_at
      `,
        { count: "exact" }
      )
      .eq("role", role)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error(`[Admin] Error fetching users with role ${role}:`, error);
      return { users: [], total: 0, pages: 0 };
    }

    return {
      users: data || [],
      total: count || 0,
      pages: Math.ceil((count || 0) / limit),
      currentPage: page,
    };
  } catch (error) {
    console.error("[Admin] Error in getUsersByRoleWithPagination:", error);
    return { users: [], total: 0, pages: 0 };
  }
}

/**
 * Search users by email or registration number
 */
export async function searchUsers(query: string) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await supabase
      .from("user_logins")
      .select(`
        id,
        email,
        registration_number,
        full_name,
        role,
        login_count,
        last_login_at
      `)
      .eq("is_active", true)
      .or(
        `email.ilike.%${query}%,registration_number.ilike.%${query}%,full_name.ilike.%${query}%`
      )
      .limit(20);

    if (error) {
      console.error("[Admin] Error searching users:", error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error("[Admin] Error in searchUsers:", error);
    return [];
  }
}

/**
 * Get login statistics
 */
export async function getLoginStats() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get total active users
    const { count: totalUsers } = await supabase
      .from("user_logins")
      .select("*", { count: "exact" })
      .eq("is_active", true);

    // Get today's logins
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count: todayLogins } = await supabase
      .from("user_logins")
      .select("*", { count: "exact" })
      .eq("is_active", true)
      .gte("last_login_at", today.toISOString());

    return {
      totalActiveUsers: totalUsers || 0,
      loginsToday: todayLogins || 0,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("[Admin] Error in getLoginStats:", error);
    return {
      totalActiveUsers: 0,
      loginsToday: 0,
      timestamp: new Date().toISOString(),
    };
  }
}
