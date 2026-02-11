-- Insert server_enabled setting if it doesn't exist
INSERT INTO server_settings (key, value, description, created_at, updated_at)
VALUES ('server_enabled', true, 'Server status toggle', NOW(), NOW())
ON CONFLICT (key) DO NOTHING;

-- Verify the data was inserted
SELECT * FROM server_settings WHERE key = 'server_enabled';
