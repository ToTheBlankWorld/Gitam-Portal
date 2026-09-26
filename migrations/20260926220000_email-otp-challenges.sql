-- Email OTP login challenges.
--
-- One row per OTP issued for the email login flow. Only the HMAC-SHA256 hash of
-- the 6-digit code is stored; the plaintext exists solely in the email Brevo
-- delivers. A challenge is consumable while consumed_at IS NULL, expires_at is
-- in the future, and attempts < the route's limit.
--
-- Indexes serve the four access patterns in the OTP routes:
--   email      -> latest active challenge + per-email cooldown/volume counts
--   request_ip -> per-IP volume counts
--   created_at -> expired-row cleanup + global daily send budget

CREATE TABLE IF NOT EXISTS public.email_otp_challenges (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       varchar(255) NOT NULL,
  otp_hash    varchar(64) NOT NULL,
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  request_ip  varchar(64),
  user_agent  varchar(255),
  created_at  timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_email_otp_challenges_email
  ON public.email_otp_challenges USING btree (email);
CREATE INDEX IF NOT EXISTS idx_email_otp_challenges_request_ip
  ON public.email_otp_challenges USING btree (request_ip);
CREATE INDEX IF NOT EXISTS idx_email_otp_challenges_created_at
  ON public.email_otp_challenges USING btree (created_at);
