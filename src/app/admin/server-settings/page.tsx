"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Power, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function ServerSettingsSkeleton() {
  return (
    <div className="space-y-6">
      {/* Server toggle card skeleton */}
      <div className="bg-card/60 border border-border/60 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonBox width={140} height={24} rounded="md" />
            <SkeletonBox width={220} height={14} rounded="sm" />
          </div>
          <SkeletonBox width={64} height={32} rounded="full" />
        </div>
        <SkeletonBox width="100%" height={100} rounded="md" />
        <SkeletonBox width={120} height={36} rounded="md" />
      </div>

      {/* Alert settings card skeleton */}
      <div className="bg-card/60 border border-border/60 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonBox width={120} height={24} rounded="md" />
            <SkeletonBox width={200} height={14} rounded="sm" />
          </div>
          <SkeletonBox width={64} height={32} rounded="full" />
        </div>
        <div className="flex gap-2">
          {[...Array(3)].map((_, i) => (
            <SkeletonBox key={i} width={80} height={32} rounded="md" />
          ))}
        </div>
        <SkeletonBox width="100%" height={80} rounded="md" />
        <SkeletonBox width={120} height={36} rounded="md" />
      </div>
    </div>
  );
}

export default function ServerSettingsPage() {
  const router = useRouter();
  const [serverEnabled, setServerEnabled] = useState(true);
  const [offlineMessage, setOfflineMessage] = useState("");
  const [alertEnabled, setAlertEnabled] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<"good" | "update" | "issue">("issue");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alertSaving, setAlertSaving] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);
  const [userRole, setUserRole] = useState<string>("");

  useEffect(() => {
    // Check access first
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
      
      // Fetch alert settings
      const alertResponse = await fetch("/api/admin/alert-settings");
      const alertResult = await alertResponse.json();
      
      if (alertResponse.ok) {
        setAlertEnabled(alertResult.enabled === true || alertResult.enabled === "true");
        setAlertMessage(alertResult.message || "");
        setAlertType((alertResult.type as "good" | "update" | "issue") || "issue");
      }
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

  if (loading) {
    return <ServerSettingsSkeleton />;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground mb-2">Server Settings</h1>
        <p className="text-muted-foreground">Manage server configuration and status</p>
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
      <Card className="bg-card/60 border-border/60 p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Server Status</h2>
            <p className="text-muted-foreground">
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
      <Card className="bg-card/60 border-border/60 p-8">
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Offline Message</h2>
            <p className="text-muted-foreground text-sm mt-1">
              Customize the message shown to users when the server is offline
            </p>
          </div>

          <textarea
            value={offlineMessage}
            onChange={(e) => setOfflineMessage(e.target.value)}
            placeholder="Enter offline message..."
            className="w-full h-32 px-4 py-3 bg-foreground/[0.04] border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors resize-none"
          />

          <p className="text-xs text-muted-foreground">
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

      {/* Connection Alert Settings Card */}
      <Card className="bg-card/60 border-border/60 p-8">
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">Connection Issues Alert</h2>
            <p className="text-muted-foreground text-sm mt-1">
              Show a warning banner on the login page to notify users about connection issues
            </p>
          </div>

          {/* Toggle */}
          {/* Was a plain <button> with nested divs: no role, no aria-checked, so
              screen readers announced it as an unlabelled button. */}
          <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-foreground/[0.04] border border-border/60 cursor-pointer">
            <span>
              <span className="block text-sm font-medium">Enable alert</span>
              <span className="block text-xs text-muted-foreground">
                Display warning on the login page
              </span>
            </span>
            <Switch checked={alertEnabled} onCheckedChange={setAlertEnabled} />
          </label>

          {/* Alert Type Selector */}
          <div>
            <label className="block text-foreground font-medium mb-2">Alert Type</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { value: "good", label: "✅ Good News", bg: "bg-green-600", border: "border-green-500" },
                { value: "update", label: "🟡 Update", bg: "bg-yellow-600", border: "border-yellow-500" },
                { value: "issue", label: "🔴 Issue", bg: "bg-red-600", border: "border-red-500" },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setAlertType(opt.value)}
                  className={cn(
                    "px-3 py-2 rounded-lg text-sm font-medium border transition-all",
                    alertType === opt.value
                      ? `${opt.bg} ${opt.border} text-foreground`
                      : "bg-foreground/[0.04] border-border text-muted-foreground hover:border-white/40"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Message */}
          <div>
            <label className="block text-foreground font-medium mb-2">Custom Alert Message</label>
            <textarea
              value={alertMessage}
              onChange={(e) => setAlertMessage(e.target.value)}
              placeholder="Enter custom alert message..."
              disabled={!alertEnabled}
              className="w-full h-24 px-4 py-3 bg-foreground/[0.04] border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors resize-none disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <p className="text-xs text-muted-foreground mt-2">
              This message will be displayed in the red alert banner on the login page
            </p>
          </div>

          {/* Save Button */}
          <Button
            onClick={async () => {
              setAlertSaving(true);
              try {
                const userEmail = localStorage.getItem("userEmail") || "admin";
                
                const response = await fetch("/api/admin/alert-settings", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-user-email": userEmail,
                  },
                  body: JSON.stringify({
                    enabled: alertEnabled,
                    message: alertMessage,
                    type: alertType,
                  }),
                });

                const result = await response.json();

                if (!response.ok) {
                  throw new Error(result.error || "Failed to save alert settings");
                }

                setMessage({ 
                  type: "success", 
                  text: "Alert settings saved successfully" 
                });

                setTimeout(() => setMessage(null), 3000);
              } catch (err) {
                const errorMessage = err instanceof Error ? err.message : "Failed to save alert settings";
                console.error("[ServerSettings] Error saving alert settings:", errorMessage);
                setMessage({ type: "error", text: errorMessage });
              } finally {
                setAlertSaving(false);
              }
            }}
            disabled={alertSaving}
            className="w-full bg-blue-600 hover:bg-blue-700 h-11 font-medium disabled:opacity-50"
          >
            {alertSaving ? "Saving..." : "Save Alert Settings"}
          </Button>
        </div>
      </Card>

      {/* Info Card */}
      <Card className="bg-blue-500/10 border-blue-500/30 p-6">
        <h3 className="text-lg font-semibold text-blue-300 mb-2">⚠️ Important</h3>
        <ul className="space-y-2 text-sm text-blue-200">
          <li>• When server is OFF, all users (except admins) will be shown a maintenance page</li>
          <li>• Admin/Owner accounts are never subject to server offline restrictions</li>
          <li>• Current users will be logged out after their session expires</li>
          <li>• All changes take effect immediately</li>
          <li>• For rate limiting management, go to Rate Limit Control page</li>
          <li>• Connection Issues Alert can be toggled independently of server status</li>
        </ul>
      </Card>
    </div>
  );
}
