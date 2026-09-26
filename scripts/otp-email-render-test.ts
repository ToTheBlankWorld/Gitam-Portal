/**
 * Renders the OTP email exactly as Brevo would receive it (fetch is stubbed,
 * nothing is sent) and validates the copy-hint change:
 *  - no JavaScript, no clipboard API, no onclick anywhere in the email
 *  - the six digit tiles remain plain selectable text
 *  - the copy hint is a static span (not a button/link)
 *
 * Usage: npx tsx scripts/otp-email-render-test.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const envPath = resolve(process.cwd(), ".env.local");
const env: Record<string, string> = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2];
}
// Dummy credentials so the module proceeds past its configuration gate -
// fetch is stubbed below, so nothing ever leaves the machine.
process.env.BREVO_API_KEY = env.BREVO_API_KEY || "xkeys-dummy-for-render-test";
process.env.BREVO_SENDER_EMAIL = "noreply@example.test";
process.env.BREVO_SENDER_NAME = "Gitam-Repo";

let captured: { url: string; body: string } | null = null;
(globalThis as { fetch: unknown }).fetch = (async (url: string, init: { body: string }) => {
  captured = { url, body: init.body };
  return { ok: true, json: async () => ({ messageId: "render-test" }) };
}) as typeof fetch;

async function main() {
const { sendOtpEmail } = await import("../src/lib/email/brevo");
const CODE = "849128";
const result = await sendOtpEmail("student@gitam.in", CODE, 5);

let failures = 0;
const check = (name: string, pass: boolean, detail?: string) => {
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!pass) failures++;
};

check("send resolved ok via stubbed fetch", result.ok === true);

if (captured) {
  const payload = JSON.parse(captured.body) as { subject: string; htmlContent: string; textContent: string };
  const { subject, htmlContent: html, textContent } = payload;
  check("htmlContent present in Brevo payload", typeof html === "string" && html.length > 0);

  check("no <script> tags in HTML", !/<script/i.test(html));
  check("no onclick/oncopy handlers", !/on(?:click|copy|copy|mouse\w+)=/i.test(html));
  check("no clipboard API usage", !/navigator\.clipboard|execCommand\s*\(|document\.execCommand/i.test(html));
  check("no javascript: URLs", !/javascript:/i.test(html));
  check("no <button> or <a> around the hint", !/<(?:button|a)[^>]*>[^<]*copy/i.test(html));

  // The hint: a plain span, no interactivity, muted color.
  check(
    "copy hint present as a static span",
    /<span style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#9ca3af;">Select the code above to copy it<\/span>/.test(html)
  );

  // Digits must remain selectable TEXT nodes inside the six tiles.
  const tileMatches = html.match(/<span style="display:inline-block;min-width:44px;[^"]*">(\d)<\/span>/g) ?? [];
  const extracted = tileMatches.map((t) => t.replace(/.*">(\d)<\/span>/, "$1")).join("");
  check("exactly six digit tiles rendered as text", tileMatches.length === 6 && extracted === CODE, extracted);
  check("OTP is NOT an image", !/<img[^>]*>/i.test(html.split("Gitam-Repo verification code")[1]?.split("This code expires")[0] ?? ""));

  // Branding + layout intact.
  check("subject unchanged", subject === "[Gitam-Repo] Login Verification Code");
  check("Gitam-Repo heading present", html.includes(">Gitam-Repo</td>"));
  check("expiry line present", html.includes("This code expires in <strong>5 minutes</strong>."));
  check("security footer present", html.includes("Never share this code with anyone."));
  check("text/plain fallback intact", textContent.includes(CODE) && textContent.includes("expires in 5 minutes"));

  console.log("\n--- tiles + hint region as Brevo will render it ---");
  const start = html.indexOf("<td align=\"center\" style=\"padding-bottom:8px;\">");
  console.log(html.slice(start, html.indexOf("This code expires") + 120).replace(/></g, ">\n<"));
} else {
  check("fetch was called (email payload captured)", false, "fetch was never invoked");
}

  console.log(failures === 0 ? "\nEmail render test passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Render test crashed:", error);
  process.exit(1);
});
