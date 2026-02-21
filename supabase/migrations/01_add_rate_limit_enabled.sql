-- Add rate_limit_enabled setting to server_settings table

INSERT INTO server_settings (key, value, description, updated_by)
VALUES ('rate_limit_enabled', 'true', 'Enable/disable daily search rate limiting', 'system')
ON CONFLICT (key) DO NOTHING;
