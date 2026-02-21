-- Create server_config table to store configurable settings
CREATE TABLE IF NOT EXISTS server_config (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  description TEXT,
  updated_by TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default rate limit
INSERT INTO server_config (key, value, description, updated_by) 
VALUES ('DAILY_SEARCH_LIMIT', '5', 'Daily search limit for regular users', 'system')
ON CONFLICT (key) DO NOTHING;

-- Enable RLS
ALTER TABLE server_config ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can read
CREATE POLICY "Public can read config" ON server_config
  FOR SELECT USING (true);

-- Policy: Only service role can write (via API)
CREATE POLICY "Service role can update config" ON server_config
  FOR UPDATE USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can insert config" ON server_config
  FOR INSERT WITH CHECK (auth.role() = 'service_role');
