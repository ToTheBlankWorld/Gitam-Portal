-- Drop old tables and functions if they exist
DROP TABLE IF EXISTS daily_search_quotas CASCADE;
DROP FUNCTION IF EXISTS cleanup_expired_quotas CASCADE;

-- Create fresh daily_search_quotas table
-- Timezone: Indian Standard Time (IST, UTC+5:30)
CREATE TABLE daily_search_quotas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email VARCHAR(255) NOT NULL UNIQUE,
    searches_today INT DEFAULT 0,
    reset_at TIMESTAMP NOT NULL,
    last_search_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Add indexes for faster lookups
CREATE INDEX idx_daily_quotas_email ON daily_search_quotas(user_email);
CREATE INDEX idx_daily_quotas_reset_at ON daily_search_quotas(reset_at);

-- Enable RLS
ALTER TABLE daily_search_quotas ENABLE ROW LEVEL SECURITY;

-- Policy: Service role can do everything
CREATE POLICY "Service role has full access" ON daily_search_quotas
  AS PERMISSIVE
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Policy: Users can read their own quota
CREATE POLICY "Users can read their own quota" ON daily_search_quotas
  AS PERMISSIVE
  FOR SELECT
  USING (user_email = auth.jwt() ->> 'email');

-- Function to cleanup expired quotas (call when needed)
-- Checks if reset_at (IST) has passed
CREATE OR REPLACE FUNCTION cleanup_expired_quotas()
RETURNS void AS $$
BEGIN
  -- Delete quotas where reset_at has passed (in IST)
  DELETE FROM daily_search_quotas
  WHERE reset_at AT TIME ZONE 'Asia/Kolkata' <= NOW() AT TIME ZONE 'Asia/Kolkata';
  
  RAISE NOTICE 'Deleted expired daily quotas (IST timezone)';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to service role
GRANT EXECUTE ON FUNCTION cleanup_expired_quotas TO authenticated, service_role;

COMMENT ON TABLE daily_search_quotas IS 'Tracks daily search quota for users. Rows are automatically deleted at midnight IST when reset_at time passes.';
COMMENT ON COLUMN daily_search_quotas.searches_today IS 'Number of searches done in current day (0-5)';
COMMENT ON COLUMN daily_search_quotas.reset_at IS 'Time when quota resets (next midnight IST). Row deleted after this time.';

