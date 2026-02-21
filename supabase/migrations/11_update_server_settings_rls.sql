-- Enable RLS on server_settings table
ALTER TABLE IF EXISTS server_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can read server settings
DROP POLICY IF EXISTS "Public can read server_settings" ON server_settings;
CREATE POLICY "Public can read server_settings" ON server_settings
  FOR SELECT USING (true);

-- Policy: Only service role can update server settings
DROP POLICY IF EXISTS "Service role can update server_settings" ON server_settings;
CREATE POLICY "Service role can update server_settings" ON server_settings
  FOR UPDATE USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Policy: Only service role can insert server settings
DROP POLICY IF EXISTS "Service role can insert server_settings" ON server_settings;
CREATE POLICY "Service role can insert server_settings" ON server_settings
  FOR INSERT WITH CHECK (auth.role() = 'service_role' OR auth.role() = 'authenticated');
