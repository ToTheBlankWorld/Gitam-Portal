-- Create user login tracking table for OAuth consent management
-- This table stores user login info to track first-time vs returning users

CREATE TABLE IF NOT EXISTS user_logins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    registration_number VARCHAR(20),
    auth_provider VARCHAR(50) DEFAULT 'google', -- google, gitam, etc.
    
    -- First login tracking
    first_login_at TIMESTAMP DEFAULT NOW(),
    last_login_at TIMESTAMP DEFAULT NOW(),
    login_count INTEGER DEFAULT 1,
    
    -- OAuth consent tracking
    oauth_consent_given BOOLEAN DEFAULT TRUE,
    oauth_scopes TEXT, -- JSON array of scopes
    
    -- User metadata
    full_name VARCHAR(255),
    profile_photo_url TEXT,
    
    -- Session tracking
    last_session_id TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_logins_email ON user_logins(email);
CREATE INDEX IF NOT EXISTS idx_user_logins_regdno ON user_logins(registration_number);
CREATE INDEX IF NOT EXISTS idx_user_logins_provider ON user_logins(auth_provider);

-- Enable Row Level Security
ALTER TABLE user_logins ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to read their own data
CREATE POLICY "Users can read their own login data" ON user_logins
    FOR SELECT USING (auth.jwt()->>'email' = email);

-- Create policy to allow service role to write data
CREATE POLICY "Service role can write login data" ON user_logins
    FOR INSERT WITH CHECK (true);

-- Create policy to allow service role to update data
CREATE POLICY "Service role can update login data" ON user_logins
    FOR UPDATE USING (true);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_logins_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_logins_timestamp_trigger
BEFORE UPDATE ON user_logins
FOR EACH ROW
EXECUTE FUNCTION update_user_logins_timestamp();
