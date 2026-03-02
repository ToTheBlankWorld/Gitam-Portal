import { useState, useEffect } from "react";

export type AlertType = "good" | "update" | "issue";

export interface AlertSettings {
  enabled: boolean;
  message: string;
  type: AlertType;
}

export function useAlertSettings() {
  const [alert, setAlert] = useState<AlertSettings>({ enabled: false, message: "", type: "issue" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAlertSettings = async () => {
      try {
        const response = await fetch("/api/admin/alert-settings");
        if (!response.ok) throw new Error("Failed to fetch alert settings");
        
        const data = await response.json();
        setAlert({
          enabled: data.enabled === true || data.enabled === "true",
          message: data.message || "",
          type: (data.type || "issue") as AlertType,
        });
      } catch (err) {
        console.error("[AlertSettings] Error fetching:", err);
        setError(err instanceof Error ? err.message : "Failed to load alert settings");
      } finally {
        setLoading(false);
      }
    };

    fetchAlertSettings();
  }, []);

  return { alert, loading, error };
}
