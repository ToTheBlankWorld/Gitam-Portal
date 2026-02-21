-- Create server_settings table for storing server status and configuration
CREATE TABLE IF NOT EXISTS server_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value TEXT DEFAULT 'true',
    description TEXT,
    updated_by VARCHAR(255),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create initial server_settings entries
INSERT INTO server_settings (key, value, description, updated_by)
VALUES 
    ('server_enabled', 'true', 'Global server on/off toggle for all users', 'system'),
    ('server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom message displayed when server is offline', 'system'),
    ('daily_search_limit', '5', 'Daily search limit for regular users (configurable)', 'system')
ON CONFLICT (key) DO NOTHING;

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_server_settings_key ON server_settings(key);
