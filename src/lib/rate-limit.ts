/**
 * Rate Limiting System - Clean & Simple
 * 
 * Timezone: Indian Standard Time (IST, UTC+5:30)
 * 
 * How it works:
 * - Regular users: 5 searches per day
 * - Admins/Owners: Unlimited searches
 * - Quota resets at midnight IST (00:00)
 * - Old rows auto-delete when reset_at time passes
 */

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getUserRole } from "@/lib/roles";

const DAILY_LIMIT = 5;
const IST_OFFSET = 5.5 * 60 * 60 * 1000; // IST is UTC+5:30

function getServiceRoleClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

/**
 * Check if rate limiting is enabled in server settings
 */
async function isRateLimitingEnabled(): Promise<boolean> {
  try {
    const supabase = getServiceRoleClient();
    const { data } = await supabase
      .from("server_settings")
      .select("value")
      .eq("key", "rate_limit_enabled")
      .single();

    if (!data) {
      // Default to enabled if not set
      return true;
    }

    // Handle both string 'true'/'false' and boolean
    return data.value === 'true' || data.value === true;
  } catch (error) {
    console.error("[Rate Limit] Error checking if enabled:", error);
    // Default to enabled on error
    return true;
  }
}

/**
 * Get next midnight in Indian Standard Time (IST)
 * Returns a UTC timestamp representing midnight IST tomorrow
 */
function getNextResetTimeIST(): Date {
  // Get current time in IST
  const now = new Date();
  const istTime = new Date(now.getTime() + IST_OFFSET);
  
  // Create midnight IST for tomorrow
  const tomorrow = new Date(istTime);
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  // Convert back to UTC
  const resetTime = new Date(tomorrow.getTime() - IST_OFFSET);
  return resetTime;
}

interface RateLimitCheckResult {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  message: string;
  resetAt?: string;
}

/**
 * Check if user has searches remaining today
 */
export async function checkDailySearchLimit(userEmail: string): Promise<RateLimitCheckResult> {
  try {
    // Check if rate limiting is enabled
    const rateLimitingEnabled = await isRateLimitingEnabled();
    const limit = DAILY_LIMIT;

    // If rate limiting is disabled, allow all searches
    if (!rateLimitingEnabled) {
      return {
        allowed: true,
        count: 0,
        limit,
        remaining: limit,
        message: "Rate limiting is disabled",
      };
    }

    const role = await getUserRole(userEmail);

    // Admins and owners have no limit
    if (role === "admin" || role === "owner") {
      return {
        allowed: true,
        count: 0,
        limit,
        remaining: limit,
        message: "No limit for admins/owners",
      };
    }

    // Regular users: check database quota
    const supabase = getServiceRoleClient();
    const now = new Date();

    // Delete expired quotas (those past their reset time)
    await supabase
      .from("daily_search_quotas")
      .delete()
      .lte("reset_at", now.toISOString());

    // Get current quota
    const { data: quota } = await supabase
      .from("daily_search_quotas")
      .select("*")
      .eq("user_email", userEmail)
      .single();

    // If no quota exists, create one
    if (!quota) {
      const { error } = await supabase
        .from("daily_search_quotas")
        .insert({
          user_email: userEmail,
          searches_today: 0,
          reset_at: getNextResetTimeIST().toISOString(),
        });

      if (error) {
        console.error("[Rate Limit] Create error:", error);
        // Fail open - allow the search
        return {
          allowed: true,
          count: 0,
          limit,
          remaining: limit,
          message: "Error checking quota (allowed)",
        };
      }

      // Return new quota (zero searches)
      return {
        allowed: true,
        count: 0,
        limit,
        remaining: limit,
        message: `You have ${limit} searches remaining today`,
      };
    }

    // Quota exists - check if limit exceeded
    const count = quota.searches_today || 0;
    const allowed = count < limit;
    const remaining = Math.max(0, limit - count);

    return {
      allowed,
      count,
      limit,
      remaining,
      resetAt: quota.reset_at,
      message: allowed
        ? `You have ${remaining} searches remaining today`
        : `Daily limit reached. Try again tomorrow!`,
    };
  } catch (error) {
    console.error("[Rate Limit] Check error:", error);
    // Fail open
    return {
      allowed: true,
      count: 0,
      limit: DAILY_LIMIT,
      remaining: DAILY_LIMIT,
      message: "Error checking quota (allowed)",
    };
  }
}

/**
 * Increment user's search count
 */
export async function incrementSearchCount(userEmail: string): Promise<boolean> {
  try {
    // Check if rate limiting is enabled
    const rateLimitingEnabled = await isRateLimitingEnabled();

    // Skip counting if rate limiting is disabled
    if (!rateLimitingEnabled) {
      return true;
    }

    const role = await getUserRole(userEmail);

    // Skip for admins/owners
    if (role === "admin" || role === "owner") {
      return true;
    }

    const supabase = getServiceRoleClient();
    const now = new Date();

    // Get current quota
    const { data: quota } = await supabase
      .from("daily_search_quotas")
      .select("*")
      .eq("user_email", userEmail)
      .single();

    if (quota) {
      // Update existing quota
      const newCount = (quota.searches_today || 0) + 1;
      const { error } = await supabase
        .from("daily_search_quotas")
        .update({
          searches_today: newCount,
          last_search_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq("user_email", userEmail);

      if (error) {
        console.error("[Rate Limit] Update error:", error);
        return false;
      }
      return true;
    } else {
      // Create new quota with count=1
      const { error } = await supabase
        .from("daily_search_quotas")
        .insert({
          user_email: userEmail,
          searches_today: 1,
          reset_at: getNextResetTimeIST().toISOString(),
          last_search_at: now.toISOString(),
        });

      if (error) {
        console.error("[Rate Limit] Insert error:", error);
        return false;
      }
      return true;
    }
  } catch (error) {
    console.error("[Rate Limit] Increment error:", error);
    return false;
  }
}

/**
 * Get user's daily search statistics
 */
export async function getDailySearchStats(userEmail: string) {
  try {
    const limit = DAILY_LIMIT;
    const supabase = getServiceRoleClient();
    const now = new Date();

    // Clean up expired quotas
    await supabase
      .from("daily_search_quotas")
      .delete()
      .lte("reset_at", now.toISOString());

    // Get quota
    const { data: quota } = await supabase
      .from("daily_search_quotas")
      .select("*")
      .eq("user_email", userEmail)
      .single();

    const count = quota?.searches_today || 0;
    const resetAt = quota?.reset_at;

    return {
      count,
      limit,
      remaining: Math.max(0, limit - count),
      resetAt,
      percentage: Math.round((count / limit) * 100),
    };
  } catch (error) {
    console.error("[Rate Limit Stats] Error:", error);
    return {
      count: 0,
      limit: DAILY_LIMIT,
      remaining: DAILY_LIMIT,
      resetAt: getNextResetTimeIST().toISOString(),
      percentage: 0,
    };
  }
}

/**
 * Reset a user's search quota (admin function)
 */
export async function resetUserQuota(userEmail: string): Promise<boolean> {
  try {
    const supabase = getServiceRoleClient();

    // Delete the user's quota entry so a fresh one gets created
    const { error } = await supabase
      .from("daily_search_quotas")
      .delete()
      .eq("user_email", userEmail);

    if (error) {
      console.error("[Rate Limit] Reset error:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("[Rate Limit] Reset quota error:", error);
    return false;
  }
}
