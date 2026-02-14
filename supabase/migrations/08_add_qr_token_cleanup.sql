-- Add index for easier cleanup queries
CREATE INDEX IF NOT EXISTS idx_qr_login_tokens_expires_at 
  ON qr_login_tokens(expires_at);

-- Create a function to delete expired tokens
CREATE OR REPLACE FUNCTION delete_expired_qr_tokens()
RETURNS void AS $$
BEGIN
  DELETE FROM qr_login_tokens 
  WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Create a trigger to run daily cleanup (using pg_cron extension if available)
-- Note: This requires the pg_cron extension to be enabled on your Supabase project
-- If not available, you can call the function from your backend periodically

-- Alternative: Clean up on insert for every new QR token created
CREATE OR REPLACE FUNCTION cleanup_expired_tokens_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM qr_login_tokens 
  WHERE expires_at < NOW() AND id != NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cleanup_expired_on_insert ON qr_login_tokens;
CREATE TRIGGER trg_cleanup_expired_on_insert
AFTER INSERT ON qr_login_tokens
FOR EACH ROW
EXECUTE FUNCTION cleanup_expired_tokens_on_insert();
