"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Power, Loader2, CheckCircle2, AlertCircle, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuotaRecord {
  id: string;
  user_email: string;
  searches_today: number;
  reset_at: string;
  last_search_at: string | null;
  created_at: string;
}

interface ApiResponse {
  data?: QuotaRecord[];
  total?: number;
  error?: string;
}

export default function RateLimitControlPage() {
  const router = useRouter();
  const [rateLimitEnabled, setRateLimitEnabled] = useState(true);
  const [quotas, setQuotas] = useState<QuotaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRateLimit, setSavingRateLimit] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [pageSize] = useState(10);
  const [userRole, setUserRole] = useState<string>("");
  const [resettingEmail, setResettingEmail] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const totalPages = Math.ceil(totalRecords / pageSize);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        // Authorization is decided server-side from the session/identity
        // cookie; a missing localStorage email must not bounce the owner out.
        const email = localStorage.getItem("userEmail") || "";

        const response = await fetch("/api/admin/check-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });

        if (!response.ok) {
          router.push("/dashboard");
          return;
        }

        const data = await response.json();
        if (!data.hasAccess) {
          router.push("/dashboard");
          return;
        }

        setUserRole(data.role);
        fetchRateLimitStatus();
        fetchQuotas();
      } catch (error) {
        console.error("Error checking access:", error);
        router.push("/dashboard");
      }
    };

    checkAccess();
  }, [router]);

  useEffect(() => {
    fetchQuotas();
  }, [currentPage]);

  const fetchRateLimitStatus = async () => {
    try {
      const response = await fetch("/api/admin/server-settings");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch settings");
      }

      const isEnabled = result.rateLimitEnabled === "true" || result.rateLimitEnabled === true;
      setRateLimitEnabled(isEnabled);
    } catch (err) {
      console.error("[RateLimit] Error fetching status:", err);
    }
  };

  const fetchQuotas = async () => {
    try {
      setLoading(true);
      const userEmail = localStorage.getItem("userEmail") || "";
      const response = await fetch(`/api/admin/rate-limit?page=${currentPage}&pageSize=${pageSize}`, {
        headers: {
          "x-user-email": userEmail,
        },
      });
      const result: ApiResponse = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch quotas");
      }

      setQuotas(result.data || []);
      setTotalRecords(result.total || 0);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load quotas";
      console.error("[RateLimit] Error fetching quotas:", errorMessage);
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const handleRateLimitToggle = async () => {
    setSavingRateLimit(true);
    setMessage(null);

    try {
      const userEmail = localStorage.getItem("userEmail") || "admin";
      const newValue = !rateLimitEnabled;

      console.log("[RateLimit] Toggling rate limit to:", newValue);

      const response = await fetch("/api/admin/server-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        body: JSON.stringify({
          rateLimitEnabled: newValue ? "true" : "false",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update settings");
      }

      console.log("[RateLimit] Rate limit update successful");
      setRateLimitEnabled(newValue);
      setMessage({
        type: "success",
        text: `Rate limiting turned ${newValue ? "ON" : "OFF"} successfully`,
      });

      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to update rate limit";
      console.error("[RateLimit] Error updating rate limit:", errorMessage);
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setSavingRateLimit(false);
    }
  };

  const handleResetQuota = async (email: string) => {
    setResettingEmail(email);
    try {
      const userEmail = localStorage.getItem("userEmail") || "";
      const response = await fetch("/api/admin/rate-limit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        body: JSON.stringify({
          action: "reset",
          userEmail: email,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to reset quota");
      }

      setMessage({
        type: "success",
        text: `Search quota reset for ${email}`,
      });

      // Refetch quotas
      fetchQuotas();
      setConfirmEmail(null);
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to reset quota";
      console.error("[RateLimit] Error resetting quota:", errorMessage);
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setResettingEmail(null);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground mb-2">Rate Limit Control</h1>
        <p className="text-muted-foreground">Manage rate limiting and view user search quotas</p>
      </div>

      {/* Message */}
      {message && (
        <div
          className={cn(
            "flex items-center gap-3 p-4 rounded-lg border",
            message.type === "success"
              ? "bg-green-500/10 border-green-500/30"
              : "bg-red-500/10 border-red-500/30"
          )}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          )}
          <p
            className={cn(
              "text-sm",
              message.type === "success" ? "text-green-300" : "text-red-300"
            )}
          >
            {message.text}
          </p>
        </div>
      )}

      {/* Rate Limiting Toggle Card */}
      <Card className="bg-card/60 border-border/60 p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Rate Limiting Status</h2>
            <p className="text-muted-foreground">
              {rateLimitEnabled
                ? "Rate limiting is ENABLED - Users can search 5 times per day"
                : "Rate limiting is DISABLED - Users can search unlimited times"}
            </p>
          </div>

          {/* Status Badge */}
          <div
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg border",
              rateLimitEnabled
                ? "bg-blue-500/10 border-blue-500/30"
                : "bg-yellow-500/10 border-yellow-500/30"
            )}
          >
            <div
              className={cn(
                "w-3 h-3 rounded-full animate-pulse",
                rateLimitEnabled ? "bg-blue-400" : "bg-yellow-400"
              )}
            />
            <span
              className={cn(
                "font-semibold",
                rateLimitEnabled ? "text-blue-300" : "text-yellow-300"
              )}
            >
              {rateLimitEnabled ? "ENABLED" : "DISABLED"}
            </span>
          </div>
        </div>

        {/* Toggle Button */}
        <Button
          onClick={handleRateLimitToggle}
          disabled={savingRateLimit}
          className={cn(
            "mt-8 w-full h-12 text-base font-medium flex items-center justify-center gap-2",
            rateLimitEnabled
              ? "bg-yellow-600 hover:bg-yellow-700"
              : "bg-blue-600 hover:bg-blue-700"
          )}
        >
          {savingRateLimit && <Loader2 className="w-5 h-5 animate-spin" />}
          <Power className="w-5 h-5" />
          {savingRateLimit
            ? "Updating..."
            : rateLimitEnabled
            ? "Disable Rate Limiting"
            : "Enable Rate Limiting"}
        </Button>
      </Card>

      {/* User Quotas Table */}
      <Card className="bg-card/60 border-border/60 p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">User Search Quotas</h2>
          <p className="text-muted-foreground text-sm mt-1">
            View and reset individual user search quotas
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
        ) : quotas.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No search quotas found yet.</p>
            <p className="text-muted-foreground/70 text-sm mt-2">
              Quotas will appear here when users start searching.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/60">
                    <th className="text-left py-3 px-4 text-muted-foreground font-semibold">Email</th>
                    <th className="text-center py-3 px-4 text-muted-foreground font-semibold">
                      Searches Today
                    </th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-semibold">Reset Time</th>
                    <th className="text-center py-3 px-4 text-muted-foreground font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {quotas.map((quota, index) => (
                    <tr
                      key={quota.id}
                      className="border-b border-border/40 hover:bg-foreground/[0.05] transition-colors"
                    >
                      <td className="py-4 px-4 text-foreground">{quota.user_email}</td>
                      <td className="py-4 px-4 text-center">
                        <span
                          className={cn(
                            "inline-flex items-center justify-center w-10 h-10 rounded-lg font-bold",
                            quota.searches_today >= 5
                              ? "bg-red-500/20 text-red-300"
                              : "bg-blue-500/20 text-blue-300"
                          )}
                        >
                          {quota.searches_today}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-foreground/80 text-sm">{formatDate(quota.reset_at)}</td>
                      <td className="py-4 px-4 text-center">
                        <button
                          onClick={() => setConfirmEmail(quota.user_email)}
                          disabled={resettingEmail === quota.user_email}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Reset quota"
                        >
                          {resettingEmail === quota.user_email ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {quotas.map((quota) => (
                <div
                  key={quota.id}
                  className="bg-foreground/[0.04] border border-border/60 rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-foreground font-medium truncate">{quota.user_email}</p>
                    <button
                      onClick={() => setConfirmEmail(quota.user_email)}
                      disabled={resettingEmail === quota.user_email}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Reset quota"
                    >
                      {resettingEmail === quota.user_email ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-muted-foreground">Searches Today</p>
                      <p className="text-foreground font-semibold">{quota.searches_today}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Reset Time</p>
                      <p className="text-foreground font-semibold text-xs">{formatDate(quota.reset_at)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-6 border-t border-border/60">
                <div className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages} (Total: {totalRecords} records)
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="bg-foreground/[0.09] hover:bg-foreground/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="bg-foreground/[0.09] hover:bg-foreground/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Info Card */}
      <Card className="bg-blue-500/10 border-blue-500/30 p-6">
        <h3 className="text-lg font-semibold text-blue-300 mb-2">ℹ️ Information</h3>
        <ul className="space-y-2 text-sm text-blue-200">
          <li>• Email: User's email address</li>
          <li>• Searches Today: Current search count (0-5 per day)</li>
          <li>• Reset Time: When the search quota will reset to 0 (Daily at midnight IST)</li>
          <li>• Click the trash icon to manually reset a user's search quota to 0</li>
          <li>• Admin/Owner accounts are never subject to rate limiting</li>
          <li>• Changes take effect immediately</li>
        </ul>
      </Card>

      {/* Confirmation Modal */}
      {confirmEmail && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl border border-slate-700/50 p-8 max-w-md w-full shadow-2xl animate-in fade-in duration-300">
            {/* Icon */}
            <div className="flex justify-center mb-6">
              <div className="p-4 bg-red-500/20 rounded-full">
                <Trash2 className="w-8 h-8 text-red-400" />
              </div>
            </div>

            {/* Title */}
            <h3 className="text-xl font-semibold tracking-tight text-foreground text-center mb-2">Reset Search Quota</h3>

            {/* Description */}
            <p className="text-foreground/80 text-center mb-8">
              Are you sure you want to reset the search quota for <span className="font-semibold text-blue-300">{confirmEmail}</span>? This action will set their searches today count to 0.
            </p>

            {/* Buttons */}
            <div className="flex gap-3">
              <Button
                onClick={() => setConfirmEmail(null)}
                disabled={resettingEmail === confirmEmail}
                className="flex-1 bg-secondary hover:bg-secondary/80 text-secondary-foreground font-medium py-2 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancel
              </Button>
              <Button
                onClick={() => handleResetQuota(confirmEmail)}
                disabled={resettingEmail === confirmEmail}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {resettingEmail === confirmEmail && <Loader2 className="w-4 h-4 animate-spin" />}
                Reset
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
