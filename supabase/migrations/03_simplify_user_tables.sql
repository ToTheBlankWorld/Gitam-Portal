-- Simplify database schema - Remove old tables and create new simplified user table
-- This migration removes all existing user-related tables and creates a clean slate

-- ============================================
-- DROP EXISTING TABLES (if they exist)
-- ============================================
DROP TABLE IF EXISTS users_with_roles CASCADE;
DROP TABLE IF EXISTS user_logins CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS faculty CASCADE;
DROP TABLE IF EXISTS admin_logs CASCADE;

-- ============================================
-- CREATE SIMPLIFIED USER TABLE
-- ============================================
CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255),
    role VARCHAR(50) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'owner')),
    
    -- Login tracking
    first_login TIMESTAMP,
    last_login TIMESTAMP,
    login_count INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for faster lookups
CREATE INDEX idx_users_email ON public.users(email);
CREATE INDEX idx_users_role ON public.users(role);
CREATE INDEX idx_users_full_name ON public.users(full_name);

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Create RLS policy to allow users to read their own data
CREATE POLICY "Users can read their own data"
    ON public.users
    FOR SELECT
    USING (auth.jwt() ->> 'email' = email);

-- Create RLS policy to allow authenticated users to read all data (for admin/owner checks)
CREATE POLICY "Authenticated users can check roles"
    ON public.users
    FOR SELECT
    USING (auth.role() = 'authenticated');

-- Grant permissions
GRANT SELECT ON public.users TO authenticated;
GRANT INSERT, UPDATE ON public.users TO authenticated;
