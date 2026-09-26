/**
 * OTP auth self-test — exercises the real lib functions and SDK call shapes
 * against the live InsForge database, then cleans up after itself.
 *
 * Usage: npx tsx scripts/otp-flow-test.ts
 *
 * Covers: email normalization/domain gate, OTP generation + hashing, the
 * challenge lifecycle (insert -> latest lookup -> attempt increment ->
 * conditional consume -> replay rejection), rate-limit cooldown/counts, and
 * ensureGitamUser create/reuse. All rows are deleted at the end.
 *
 * Markers used for cleanup: request_ip = 203.0.113.1 (TEST-NET-3),
 * emails = zz-otp-selftest*@gitam.in.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// --- load .env.local (same pattern as glearn-bench) ---
const envPath = resolve(process.cwd(), ".env.local");
const env: Record<string, string> = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2];
}
process.env.NEXT_PUBLIC_INSFORGE_URL ||= env.NEXT_PUBLIC_INSFORGE_URL || "";
process.env.INSFORGE_SERVICE_KEY ||= env.INSFORGE_SERVICE_KEY || "";
process.env.SESSION_SECRET ||= env.SESSION_SECRET || "selftest-secret";

import {
  generateOtp,
  hashOtp,
  isGitamEmail,
  isWellFormedOtp,
  normalizeEmail,
  otpMatches,
  OTP_LENGTH,
} from "../src/lib/auth/otp";
import { checkOtpSendAllowed, pruneExpiredChallenges } from "../src/lib/auth/otp-rate-limit";
import { ensureGitamUser } from "../src/lib/auth/ensure-user";
import { createInsForgeServiceClient } from "../src/lib/insforge/server";

const TEST_EMAIL = "zz-otp-selftest@gitam.in";
const TEST_IP = "203.0.113.1";

let failures = 0;
function check(name: string, pass: boolean, detail?: string) {
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!pass) failures++;
}

async function main() {
  // ---- offline primitives -------------------------------------------------
  const otp = generateOtp();
  check("generateOtp is 6 digits", isWellFormedOtp(otp) && otp.length === OTP_LENGTH, otp);

  const hash = hashOtp(otp);
  check("hashOtp is 64-hex sha256", /^[0-9a-f]{64}$/.test(hash));
  check("hashOtp deterministic", hash === hashOtp(otp));
  check("hashOtp distinguishes inputs", hash !== hashOtp("000000".padStart(OTP_LENGTH, "9")));

  check("otpMatches accepts correct", otpMatches(otp, hash));
  check("otpMatches rejects wrong", !otpMatches(otp === "123456" ? "654321" : "123456", hash));

  // A corrupted stored hash must fail closed (no crash, no match).
  check("otpMatches fails closed on malformed stored hash", !otpMatches(otp, "nothex"));

  const emailMatrix: Array<[string, string | null, boolean]> = [
    ["  Student@GITAM.IN ", "student@gitam.in", true],
    ["First.Last@Student.Gitam.edu", "first.last@student.gitam.edu", true],
    ["student@gmail.com", "student@gmail.com", false],
    ["student@yahoo.com", "student@yahoo.com", false],
    ["attacker@fake-gitam.in", "attacker@fake-gitam.in", false],
    ["attacker@gitam.in.evil.com", "attacker@gitam.in.evil.com", false],
    ["not-an-email", null, false],
    ["a@b", null, false],
    ["", null, false],
  ];
  for (const [input, normalized, allowed] of emailMatrix) {
    const result = normalizeEmail(input);
    check(
      `normalizeEmail(${JSON.stringify(input)})`,
      result === normalized,
      `got ${JSON.stringify(result)}`
    );
    if (result) check(`  domain gate ${result}`, isGitamEmail(result) === allowed);
  }

  // ---- challenge lifecycle against the live DB ----------------------------
  const insforge = createInsForgeServiceClient();

  // Clear any leftovers from a previous run first.
  await insforge.database.from("email_otp_challenges").delete().eq("request_ip", TEST_IP);
  await insforge.database.from("users").delete().eq("email", TEST_EMAIL);

  // Rate limit: fresh email + IP must be allowed.
  const first = await checkOtpSendAllowed(TEST_EMAIL, TEST_IP);
  check("rate limit allows first request", first.allowed);

  // Insert a challenge exactly like the route does.
  const code = generateOtp();
  const { data: inserted, error: insertError } = await insforge.database
    .from("email_otp_challenges")
    .insert([
      {
        email: TEST_EMAIL,
        otp_hash: hashOtp(code),
        expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        request_ip: TEST_IP,
        user_agent: "selftest",
      },
    ])
    .select("id")
    .single();
  check("challenge insert (array + single) works", !!inserted && !insertError, insertError?.message);
  if (!inserted) throw new Error("cannot continue without the challenge row");

  // Supersede older rows: the route consumes every other unconsumed challenge.
  const { error: supersedeError } = await insforge.database
    .from("email_otp_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("email", TEST_EMAIL)
    .is("consumed_at", null)
    .neq("id", inserted.id);
  check("supersede update (.is null + .neq) works", !supersedeError, supersedeError?.message);

  // Cooldown: a second request for the same email must be blocked.
  const second = await checkOtpSendAllowed(TEST_EMAIL, TEST_IP);
  check(
    "cooldown blocks immediate resend",
    !second.allowed && (second.retryAfterSeconds ?? 0) > 0,
    `retryAfter=${second.retryAfterSeconds}`
  );

  // Latest-challenge lookup, exactly like verify-otp.
  const { data: challenge } = await insforge.database
    .from("email_otp_challenges")
    .select("id, otp_hash, expires_at, attempts, consumed_at")
    .eq("email", TEST_EMAIL)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  check("latest challenge lookup works", !!challenge && challenge.id === inserted.id);

  // Wrong code burns an attempt.
  const wrongCode = code === "000000" ? "111111" : "000000";
  await insforge.database
    .from("email_otp_challenges")
    .update({ attempts: (challenge?.attempts ?? 0) + 1 })
    .eq("id", inserted.id);
  const { data: afterWrong } = await insforge.database
    .from("email_otp_challenges")
    .select("attempts")
    .eq("id", inserted.id)
    .single();
  check("attempt increment works", afterWrong?.attempts === 1);

  // Conditional single-use consume (correct code path).
  const { data: consumed } = await insforge.database
    .from("email_otp_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", inserted.id)
    .is("consumed_at", null)
    .select("id");
  check("conditional consume consumes exactly once", !!consumed && consumed.length === 1);

  // Replay: second consume attempt must match nothing.
  const { data: replayed } = await insforge.database
    .from("email_otp_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", inserted.id)
    .is("consumed_at", null)
    .select("id");
  check("replay consume matches zero rows", !replayed || replayed.length === 0);

  // OTP match against the stored hash (what verify-otp does).
  const { data: storedHashRow } = await insforge.database
    .from("email_otp_challenges")
    .select("otp_hash")
    .eq("id", inserted.id)
    .single();
  check("stored hash verifies with the issued code", !!storedHashRow && otpMatches(code, storedHashRow.otp_hash));

  // ---- ensureGitamUser -----------------------------------------------------
  const created = await ensureGitamUser(TEST_EMAIL, "Selftest");
  check("ensureGitamUser creates a plain user", created.isNewUser && created.role === "user" && !created.isBanned);

  const again = await ensureGitamUser(TEST_EMAIL, "Selftest");
  check("ensureGitamUser reuses without duplicating", !again.isNewUser && again.role === "user");

  const { count: duplicateCount, error: dupError } = await insforge.database
    .from("users")
    .select("id", { count: "exact" })
    .eq("email", TEST_EMAIL);
  check("exactly one users row exists", !dupError && duplicateCount === 1, `count=${duplicateCount}`);

  // ---- housekeeping --------------------------------------------------------
  await pruneExpiredChallenges();
  check("pruneExpiredChallenges runs", true);

  // ---- cleanup -------------------------------------------------------------
  await insforge.database.from("email_otp_challenges").delete().eq("request_ip", TEST_IP);
  await insforge.database.from("users").delete().eq("email", TEST_EMAIL);

  const { count: leftover } = await insforge.database
    .from("email_otp_challenges")
    .select("id", { count: "exact" })
    .eq("request_ip", TEST_IP);
  check("cleanup removed all test rows", (leftover ?? 0) === 0, `leftover=${leftover}`);

  console.log(failures === 0 ? "\nAll OTP self-tests passed." : `\n${failures} test(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Self-test crashed:", error);
  process.exit(1);
});
