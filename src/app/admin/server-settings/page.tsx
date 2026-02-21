"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Power, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ServerSettingsPage() {
  const router = useRouter();
  const [serverEnabled, setServerEnabled] = useState(true);
  const [offlineMessage, setOfflineMessage] = useState("");
  const [rateLimitEnabled, setRateLimitEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingRateLimit, setSavingRateLimit] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);
  const [userRole, setUserRole] = useState<string>("");

  useEffect(() => {
    // Check access first
    const checkAccess = async () => {
      try {
        const email = localStorage.getItem("userEmail") || "";
        if (!email) {
          router.push("/");
          return;
        }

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
        fetchServerSettings();
      } catch (error) {
        console.error("Error checking access:", error);
        router.push("/dashboard");
      }
    };

    checkAccess();
  }, [router]);

  const fetchServerSettings = async () => {
    try {
      console.log("[ServerSettings] Fetching server settings via API...");
      
      const response = await fetch("/api/admin/server-settings");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to fetch settings");
      }

      console.log("[ServerSettings] Settings loaded:", result);
      // Convert string 'true'/'false' to boolean
      const isEnabled = result.value === 'true' || result.value === true;
      setServerEnabled(isEnabled);
      const DEFAULT_MESSAGE = "We're conducting scheduled maintenance. Please check back shortly.";
      setOfflineMessage(result.offlineMessage || DEFAULT_MESSAGE);
      const isRateLimitEnabled = result.rateLimitEnabled === 'true' || result.rateLimitEnabled === true;
      setRateLimitEnabled(isRateLimitEnabled);
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load settings";
      console.error("[ServerSettings] Error fetching server settings:", errorMessage);
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const userEmail = localStorage.getItem("userEmail") || "admin";
      const newValue = !serverEnabled;
      
      console.log("[ServerSettings] Toggling server to:", newValue);
      
      const response = await fetch("/api/admin/server-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        body: JSON.stringify({
          value: newValue ? 'true' : 'false',
          offlineMessage: offlineMessage,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update settings");
      }

      console.log("[ServerSettings] Update successful");
      setServerEnabled(newValue);
      setMessage({ 
        type: "success", 
        text: `Server turned ${newValue ? "ON" : "OFF"} successfully` 
      });

      // Clear message after 3 seconds
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to update settings";
      console.error("[ServerSettings] Error updating settings:", errorMessage);
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setSaving(false);
    }
  };

  const handleRateLimitToggle = async () => {
    setSavingRateLimit(true);
    setMessage(null);

    try {
      const userEmail = localStorage.getItem("userEmail") || "admin";
      const newValue = !rateLimitEnabled;
      
      console.log("[ServerSettings] Toggling rate limit to:", newValue);
      
      const response = await fetch("/api/admin/server-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        body: JSON.stringify({
          rateLimitEnabled: newValue ? 'true' : 'false',
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update settings");
      }

      console.log("[ServerSettings] Rate limit update successful");
      setRateLimitEnabled(newValue);
      setMessage({ 
        type: "success", 
        text: `Rate limiting turned ${newValue ? "ON" : "OFF"} successfully` 
      });

      // Clear message after 3 seconds
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to update rate limit";
      console.error("[ServerSettings] Error updating rate limit:", errorMessage);
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setSavingRateLimit(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Server Settings</h1>
        <p className="text-gray-400">Manage server configuration and status</p>
      </div>

      {/* Message */}
      {message && (
        <div className={cn(
          "flex items-center gap-3 p-4 rounded-lg border",
          message.type === "success" 
            ? "bg-green-500/10 border-green-500/30"
            : "bg-red-500/10 border-red-500/30"
        )}>
          {message.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          )}
          <p className={cn(
            "text-sm",
            message.type === "success" ? "text-green-300" : "text-red-300"
          )}>
            {message.text}
          </p>
        </div>
      )}

      {/* Server Status Card */}
      <Card className="bg-chitti-dark-light border-white/10 p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white">Server Status</h2>
            <p className="text-gray-400">
              {serverEnabled 
                ? "Server is currently ON - All users can access the application"
                : "Server is currently OFF - Users will see a maintenance page"
              }
            </p>
          </div>

          {/* Status Badge */}
          <div className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg border",
            serverEnabled
              ? "bg-green-500/10 border-green-500/30"
              : "bg-red-500/10 border-red-500/30"
          )}>
            <div className={cn(
              "w-3 h-3 rounded-full animate-pulse",
              serverEnabled ? "bg-green-400" : "bg-red-400"
            )} />
            <span className={cn(
              "font-semibold",
              serverEnabled ? "text-green-300" : "text-red-300"
            )}>
              {serverEnabled ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
        </div>

        {/* Toggle Button */}
        <Button
          onClick={handleToggle}
          disabled={saving}
          className={cn(
            "mt-8 w-full h-12 text-base font-medium flex items-center justify-center gap-2",
            serverEnabled
              ? "bg-red-600 hover:bg-red-700"
              : "bg-green-600 hover:bg-green-700"
          )}
        >
          {saving && <Loader2 className="w-5 h-5 animate-spin" />}
          <Power className="w-5 h-5" />
          {saving ? "Updating..." : serverEnabled ? "Turn Server OFF" : "Turn Server ON"}
        </Button>
      </Card>

      {/* Offline Message Card */}
      <Card className="bg-chitti-dark-light border-white/10 p-8">
        <div className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold text-white">Offline Message</h2>
            <p className="text-gray-400 text-sm mt-1">
              Customize the message shown to users when the server is offline
            </p>
          </div>

          <textarea
            value={offlineMessage}
            onChange={(e) => setOfflineMessage(e.target.value)}
            placeholder="Enter offline message..."
            className="w-full h-32 px-4 py-3 bg-black/50 border border-white/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors resize-none"
          />

          <p className="text-xs text-gray-400">
            Leave empty to use default message: "We're conducting scheduled maintenance. Please check back shortly."
          </p>

          <Button
            onClick={async () => {
              try {
                const userEmail = localStorage.getItem("userEmail") || "admin";
                
                const response = await fetch("/api/admin/server-settings", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-user-email": userEmail,
                  },
                  body: JSON.stringify({
                    value: serverEnabled,
                    offlineMessage: offlineMessage,
                  }),
                });

                const result = await response.json();

                if (!response.ok) {
                  throw new Error(result.error || "Failed to save message");
                }

                // Update with the returned message (may be default if empty was sent)
                setOfflineMessage(result.offlineMessage);

                setMessage({ 
                  type: "success", 
                  text: "Offline message saved successfully" 
                });

                setTimeout(() => setMessage(null), 3000);
              } catch (err) {
                const errorMessage = err instanceof Error ? err.message : "Failed to save message";
                console.error("[ServerSettings] Error saving message:", errorMessage);
                setMessage({ type: "error", text: errorMessage });
              }
            }}
            className="w-full bg-blue-600 hover:bg-blue-700 h-11 font-medium"
          >
            Save Message
          </Button>
        </div>
      </Card>

      {/* Rate Limiting Card */}
      <Card className="bg-chitti-dark-light border-white/10 p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white">Rate Limiting</h2>
            <p className="text-gray-400">
              {rateLimitEnabled 
                ? "Rate limiting is ENABLED - Users can search 5 times per day"
                : "Rate limiting is DISABLED - Users can search unlimited times"
              }
            </p>
          </div>

          {/* Status Badge */}
          <div className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg border",
            rateLimitEnabled
              ? "bg-blue-500/10 border-blue-500/30"
              : "bg-yellow-500/10 border-yellow-500/30"
          )}>
            <div className={cn(
              "w-3 h-3 rounded-full animate-pulse",
              rateLimitEnabled ? "bg-blue-400" : "bg-yellow-400"
            )} />
            <span className={cn(
              "font-semibold",
              rateLimitEnabled ? "text-blue-300" : "text-yellow-300"
            )}>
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
          {savingRateLimit ? "Updating..." : rateLimitEnabled ? "Disable Rate Limiting" : "Enable Rate Limiting"}
        </Button>
      </Card>

      {/* Info Card */}
      <Card className="bg-blue-500/10 border-blue-500/30 p-6">
        <h3 className="text-lg font-semibold text-blue-300 mb-2">⚠️ Important</h3>
        <ul className="space-y-2 text-sm text-blue-200">
          <li>• When server is OFF, all users (except admins) will be shown a maintenance page</li>
          <li>• When rate limiting is ON, regular users can search 5 times per day (resets daily at midnight IST)</li>
          <li>• Admin/Owner accounts are never subject to rate limiting or server offline restrictions</li>
          <li>• Current users will be logged out after their session expires</li>
          <li>• All changes take effect immediately</li>
        </ul>
      </Card>
    </div>
  );
}
