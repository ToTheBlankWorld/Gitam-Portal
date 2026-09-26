import { createInsForgeServiceClient } from "@/lib/insforge/server";
import { requireRole } from "@/lib/role-middleware";

export async function GET() {
  try {
    const insforge = createInsForgeServiceClient();

    // Fetch alert_enabled setting
    const { data: enabledData, error: enabledError } = await insforge.database
      .from("server_settings")
      .select("*")
      .eq("key", "alert_enabled")
      .maybeSingle();

    // Fetch alert_message setting
    const { data: messageData, error: messageError } = await insforge.database
      .from("server_settings")
      .select("*")
      .eq("key", "alert_message")
      .maybeSingle();

    // Fetch alert_type setting
    const { data: typeData, error: typeError } = await insforge.database
      .from("server_settings")
      .select("*")
      .eq("key", "alert_type")
      .maybeSingle();

    if (enabledError) {
      console.error("[AlertSettings] Error fetching enabled:", enabledError);
    }
    if (messageError) {
      console.error("[AlertSettings] Error fetching message:", messageError);
    }
    if (typeError) {
      console.error("[AlertSettings] Error fetching type:", typeError);
    }

    return Response.json({
      enabled: enabledData?.value === "true" || enabledData?.value === true || false,
      message: messageData?.value || "",
      type: typeData?.value || "issue",
    });
  } catch (error) {
    console.error("[AlertSettings] GET Error:", error);
    return Response.json(
      { error: "Failed to fetch alert settings" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    // Owner-only mutation. GET stays public on purpose: the login page reads
    // the alert banner. Identity comes from the session cookie, not headers.
    const auth = await requireRole("owner");
    if (!auth.ok) return auth.response;
    const userEmail = auth.email;

    const { enabled, message, type } = await request.json();
    const insforge = createInsForgeServiceClient();

    // Update alert_enabled
    if (enabled !== undefined) {
      const { error: enabledError } = await insforge.database
        .from("server_settings")
        .upsert(
          {
            key: "alert_enabled",
            value: enabled ? "true" : "false",
            description: "Alert system toggle",
            updated_by: userEmail,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "key" }
        );

      if (enabledError) {
        console.error("[AlertSettings] Error updating enabled:", enabledError);
        return Response.json(
          { error: `Failed to update alert enabled: ${enabledError.message}` },
          { status: 500 }
        );
      }
    }

    // Update alert_message
    if (message !== undefined) {
      const { error: messageError } = await insforge.database
        .from("server_settings")
        .upsert(
          {
            key: "alert_message",
            value: message,
            description: "Custom alert message text",
            updated_by: userEmail,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "key" }
        );

      if (messageError) {
        console.error("[AlertSettings] Error updating message:", messageError);
        return Response.json(
          { error: `Failed to update alert message: ${messageError.message}` },
          { status: 500 }
        );
      }
    }

    // Update alert_type
    if (type !== undefined) {
      const { error: typeError } = await insforge.database
        .from("server_settings")
        .upsert(
          {
            key: "alert_type",
            value: type,
            description: "Alert type: good, update, or issue",
            updated_by: userEmail,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "key" }
        );

      if (typeError) {
        console.error("[AlertSettings] Error updating type:", typeError);
        return Response.json(
          { error: `Failed to update alert type: ${typeError.message}` },
          { status: 500 }
        );
      }
    }

    return Response.json({
      success: true,
      message: "Alert settings updated successfully",
    });
  } catch (error) {
    console.error("[AlertSettings] POST Error:", error);
    return Response.json(
      { error: "Failed to update alert settings" },
      { status: 500 }
    );
  }
}
