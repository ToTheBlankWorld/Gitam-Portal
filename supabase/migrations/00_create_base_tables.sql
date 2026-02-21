-- ============================================
-- GITAM Repo - Clean Base Schema
-- Version: 1.0.0
-- Only 4 essential working tables
-- ============================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABLE 1: user_logins (renamed to users in Supabase)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    registration_number VARCHAR(20),
    auth_provider VARCHAR(50) DEFAULT 'google',
    
    first_login_at TIMESTAMP DEFAULT NOW(),
    last_login_at TIMESTAMP DEFAULT NOW(),
    login_count INTEGER DEFAULT 1,
    
    oauth_consent_given BOOLEAN DEFAULT TRUE,
    oauth_scopes TEXT,
    
    full_name VARCHAR(255),
    profile_photo_url TEXT,
    
    last_session_id TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_regdno ON users(registration_number);
CREATE INDEX IF NOT EXISTS idx_users_provider ON users(auth_provider);

-- ============================================
-- TABLE 2: search_history
-- ============================================
CREATE TABLE IF NOT EXISTS search_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email VARCHAR(255) NOT NULL,
    searched_reg_no VARCHAR(20) NOT NULL,
    searched_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_email ON search_history(user_email);
CREATE INDEX IF NOT EXISTS idx_search_history_reg_no ON search_history(searched_reg_no);
CREATE INDEX IF NOT EXISTS idx_search_history_created_at ON search_history(created_at);
CREATE INDEX IF NOT EXISTS idx_search_history_email_created_at ON search_history(user_email, created_at DESC);

-- ============================================
-- TABLE 3: server_settings
-- ============================================
CREATE TABLE IF NOT EXISTS server_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value TEXT DEFAULT 'true',
    description TEXT,
    updated_by VARCHAR(255),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_server_settings_key ON server_settings(key);

INSERT INTO server_settings (key, value, description, updated_by)
VALUES 
    ('server_enabled', 'true', 'Global server on/off toggle', 'system'),
    ('server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom offline message', 'system'),
    ('daily_search_limit', '5', 'Daily search limit for regular users', 'system')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- TABLE 4: daily_search_quotas
-- ============================================
CREATE TABLE IF NOT EXISTS daily_search_quotas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email VARCHAR(255) UNIQUE NOT NULL,
    searches_today INTEGER DEFAULT 0,
    reset_at TIMESTAMP NOT NULL,
    last_search_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_quotas_email ON daily_search_quotas(user_email);
CREATE INDEX IF NOT EXISTS idx_daily_quotas_reset ON daily_search_quotas(reset_at);

-- ============================================
-- ROW LEVEL SECURITY (Simple & Working)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE server_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_search_quotas ENABLE ROW LEVEL SECURITY;

-- Users table RLS
CREATE POLICY "users_can_read_own_data" ON users
    FOR SELECT USING (auth.jwt()->>'email' = email OR auth.role() = 'service_role');

CREATE POLICY "service_role_write_users" ON users
    FOR INSERT WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "service_role_update_users" ON users
    FOR UPDATE USING (auth.role() = 'service_role');

-- Search history RLS
CREATE POLICY "allow_insert_search_history" ON search_history
    FOR INSERT WITH CHECK (true);

CREATE POLICY "allow_select_search_history" ON search_history
    FOR SELECT USING (true);

-- Server settings RLS
CREATE POLICY "public_read_settings" ON server_settings
    FOR SELECT USING (true);

-- Daily quotas RLS
CREATE POLICY "allow_quota_operations" ON daily_search_quotas
    FOR ALL USING (true) WITH CHECK (true);
