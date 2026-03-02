-- ============================================================================
-- InsForge Database Schema Creation
-- Run this FIRST before importing data
-- ============================================================================

-- SECTION 1: Create server_settings table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "public"."server_settings" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key VARCHAR(255) NOT NULL UNIQUE,
  value TEXT,
  description TEXT,
  updated_by VARCHAR(255),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- SECTION 2: Create daily_search_quotas table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "public"."daily_search_quotas" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email VARCHAR(255) NOT NULL,
  searches_today INTEGER DEFAULT 0,
  reset_at TIMESTAMP WITH TIME ZONE,
  last_search_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_email)
);

-- SECTION 3: Create search_history table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "public"."search_history" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email VARCHAR(255) NOT NULL,
  searched_reg_no VARCHAR(255) NOT NULL,
  searched_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_email, searched_reg_no)
);

-- SECTION 4: Create users table
-- ============================================================================
CREATE TABLE IF NOT EXISTS "public"."users" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(50) DEFAULT 'user',
  first_login TIMESTAMP WITH TIME ZONE,
  last_login TIMESTAMP WITH TIME ZONE,
  login_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  is_banned BOOLEAN DEFAULT false,
  full_name TEXT
);

-- SECTION 5: Create user_logins table (for audit trail)
-- ============================================================================
CREATE TABLE IF NOT EXISTS "public"."user_logins" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  registration_number VARCHAR(255),
  full_name TEXT,
  role VARCHAR(50) DEFAULT 'user',
  login_count INTEGER DEFAULT 0,
  last_login_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- SECTION 6: Create indexes for better query performance
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_server_settings_key ON "public"."server_settings"(key);
CREATE INDEX IF NOT EXISTS idx_daily_search_quotas_email ON "public"."daily_search_quotas"(user_email);
CREATE INDEX IF NOT EXISTS idx_search_history_email ON "public"."search_history"(user_email);
CREATE INDEX IF NOT EXISTS idx_users_email ON "public"."users"(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON "public"."users"(role);
CREATE INDEX IF NOT EXISTS idx_user_logins_email ON "public"."user_logins"(email);
CREATE INDEX IF NOT EXISTS idx_user_logins_role ON "public"."user_logins"(role);

-- All tables created successfully!
