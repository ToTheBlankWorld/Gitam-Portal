/**
 * Brevo Transactional Email client - server-side only.
 *
 * BREVO_API_KEY never leaves the server: this module is imported exclusively
 * by API routes, so it must never be pulled into a client component. The key
 * is read from the environment at call time and is never logged, returned, or
 * embedded in error messages shown to users.
 *
 * Environment variables (see .env.example):
 *   BREVO_API_KEY       - xkeys... key from Brevo > SMTP & API
 *   BREVO_SENDER_EMAIL  - a sender verified in the Brevo account
 *   BREVO_SENDER_NAME   - display name, defaults to "Gitam-Repo"
 */

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

export type SendOtpFailure = "not_configured" | "send_failed";

export interface SendOtpResult {
  ok: boolean;
  /** Kind of failure - the route maps this to a generic user-facing error. */
  failure?: SendOtpFailure;
  /** HTTP status Brevo returned, for server logs only. */
  brevoStatus?: number;
}

interface BrevoSendResponse {
  messageId?: string;
  messageIds?: string[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOtpEmail(code: string, expiresInMinutes: number): { subject: string; html: string; text: string } {
  const subject = "[Gitam-Repo] Login Verification Code";

  const text = [
    "Your Gitam-Repo verification code is:",
    "",
    code,
    "",
    `This code expires in ${expiresInMinutes} minutes.`,
    "",
    "If you did not request this code, you can safely ignore this email.",
  ].join("\n");

  const digits = code
    .split("")
    .map(
      (d) =>
        `<td style="padding:0 6px;"><span style="display:inline-block;min-width:44px;padding:14px 0;border-radius:10px;background:#0d0d0d;color:#ffffff;font-size:26px;font-weight:700;font-family:Arial,Helvetica,sans-serif;text-align:center;">${d}</span></td>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f5f7;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;padding:36px 32px;font-family:Arial,Helvetica,sans-serif;">
          <tr>
            <td style="font-size:20px;font-weight:700;color:#0d0d0d;padding-bottom:4px;">Gitam-Repo</td>
          </tr>
          <tr>
            <td style="font-size:15px;color:#4b5563;padding-bottom:24px;">Your login verification code</td>
          </tr>
          <tr>
            <td style="font-size:14px;color:#374151;padding-bottom:16px;">Your Gitam-Repo verification code is:</td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:8px;">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:22px;">
              <!-- Email clients (Gmail, Outlook, Apple Mail) block JavaScript and
                   clipboard APIs, so a real copy button cannot work. The digits
                   above are plain selectable text - this is a static hint only. -->
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#9ca3af;">Select the code above to copy it</span>
            </td>
          </tr>
          <tr>
            <td style="font-size:14px;color:#374151;padding-bottom:8px;">This code expires in <strong>${expiresInMinutes} minutes</strong>.</td>
          </tr>
          <tr>
            <td style="font-size:14px;color:#374151;padding-bottom:24px;">If you did not request this code, you can safely ignore this email.</td>
          </tr>
          <tr>
            <td style="border-top:1px solid #e5e7eb;padding-top:16px;font-size:12px;color:#9ca3af;">You are receiving this email because a login code was requested for Gitam-Repo. Never share this code with anyone.</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

/**
 * Send a login OTP via Brevo. The plaintext code is passed in, embedded in the
 * message, and never logged or persisted by this module.
 */
export async function sendOtpEmail(
  toEmail: string,
  code: string,
  expiresInMinutes: number
): Promise<SendOtpResult> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    console.error("[Brevo] BREVO_API_KEY / BREVO_SENDER_EMAIL are not configured");
    return { ok: false, failure: "not_configured" };
  }

  const senderName = process.env.BREVO_SENDER_NAME || "Gitam-Repo";
  const { subject, html, text } = buildOtpEmail(code, expiresInMinutes);

  try {
    const response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: toEmail }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      // Log status only - never the request body or the API key.
      console.error(`[Brevo] Send failed with HTTP ${response.status}`);
      return { ok: false, failure: "send_failed", brevoStatus: response.status };
    }

    const body = (await response.json()) as BrevoSendResponse;
    const messageId = body.messageId ?? body.messageIds?.[0] ?? "(none)";
    console.log(`[Brevo] OTP email accepted for delivery (messageId: ${messageId})`);
    return { ok: true };
  } catch (error) {
    console.error("[Brevo] Send request error:", error instanceof Error ? error.message : error);
    return { ok: false, failure: "send_failed" };
  }
}
