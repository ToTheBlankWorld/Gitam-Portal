-- ============================================
-- ROLE-BASED ACCESS CONTROL SETUP SCRIPT
-- ============================================
-- Copy and paste these commands in Supabase SQL Editor
-- Execute in order

-- ============================================
-- STEP 1: Add Role Column to user_logins Table
-- ============================================

ALTER TABLE user_logins
ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user' 
CHECK (role IN ('user', 'admin', 'owner'));

-- ============================================
-- STEP 2: Create Index for Performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_user_logins_role ON user_logins(role);

-- ============================================
-- STEP 3: Create View for Active Users with Roles
-- ============================================

CREATE OR REPLACE VIEW users_with_roles AS
SELECT 
    id,
    email,
    registration_number,
    full_name,
    profile_photo_url,
    role,
    auth_provider,
    login_count,
    first_login_at,
    last_login_at,
    is_active,
    created_at,
    updated_at
FROM user_logins
WHERE is_active = TRUE;

-- ============================================
-- STEP 4: UPDATE RLS POLICIES
-- ============================================

-- Drop existing policies (if they exist)
DROP POLICY IF EXISTS "Users can read their own login data" ON user_logins;

-- Create new policy with role support
CREATE POLICY "Users can read their own data or admins can read all" ON user_logins
    FOR SELECT USING (
        auth.jwt()->>'email' = email 
        OR (auth.jwt()->>'email' IN (SELECT email FROM user_logins WHERE role IN ('admin', 'owner')))
    );

-- ============================================
-- STEP 5: ASSIGN INITIAL ROLES
-- ============================================

-- Replace 'your-email@example.com' with your actual email
UPDATE user_logins 
SET role = 'owner' 
WHERE email = 'your-email@example.com';

-- Optional: Assign other admins
-- UPDATE user_logins 
-- SET role = 'admin' 
-- WHERE email IN ('admin1@example.com', 'admin2@example.com');

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Check role column was added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'user_logins' AND column_name = 'role';

-- View role distribution
SELECT role, COUNT(*) as user_count 
FROM user_logins 
WHERE is_active = TRUE 
GROUP BY role;

-- Check all users with their roles
SELECT email, role, login_count, last_login_at 
FROM user_logins 
WHERE is_active = TRUE
ORDER BY created_at DESC;

-- Check if your account is owner
SELECT email, role 
FROM user_logins 
WHERE email = 'your-email@example.com';

-- ============================================
-- USEFUL QUERIES FOR ADMIN
-- ============================================

-- Find all owners
SELECT email, full_name, role 
FROM user_logins 
WHERE role = 'owner';

-- Find all admins
SELECT email, full_name, role, last_login_at 
FROM user_logins 
WHERE role = 'admin';

-- Count users by role
SELECT 
    role,
    COUNT(*) as total,
    COUNT(CASE WHEN last_login_at > NOW() - INTERVAL '30 days' THEN 1 END) as active_30d,
    COUNT(CASE WHEN last_login_at > NOW() - INTERVAL '7 days' THEN 1 END) as active_7d
FROM user_logins 
WHERE is_active = TRUE 
GROUP BY role;

-- Find inactive users
SELECT email, full_name, role, last_login_at 
FROM user_logins 
WHERE is_active = TRUE 
AND last_login_at < NOW() - INTERVAL '90 days'
ORDER BY last_login_at ASC;

-- Find users who never logged in
SELECT email, full_name, role, created_at 
FROM user_logins 
WHERE is_active = TRUE 
AND first_login_at IS NULL
ORDER BY created_at DESC;

-- ============================================
-- ROLE MANAGEMENT QUERIES
-- ============================================

-- Promote user to admin
UPDATE user_logins 
SET role = 'admin', updated_at = NOW() 
WHERE email = 'user@example.com';

-- Demote admin back to user
UPDATE user_logins 
SET role = 'user', updated_at = NOW() 
WHERE email = 'admin@example.com';

-- Deactivate a user
UPDATE user_logins 
SET is_active = FALSE, updated_at = NOW() 
WHERE email = 'user@example.com';

-- Reactivate a user
UPDATE user_logins 
SET is_active = TRUE, updated_at = NOW() 
WHERE email = 'user@example.com';

-- ============================================
-- AUDIT QUERIES
-- ============================================

-- Recently modified roles
SELECT email, role, updated_at 
FROM user_logins 
WHERE updated_at > NOW() - INTERVAL '7 days'
ORDER BY updated_at DESC;

-- Users created last 24 hours
SELECT email, full_name, role, created_at 
FROM user_logins 
WHERE created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;

-- Most active users (by login count)
SELECT email, full_name, role, login_count 
FROM user_logins 
WHERE is_active = TRUE 
ORDER BY login_count DESC 
LIMIT 20;

-- Login activity by role
SELECT 
    role,
    COUNT(DISTINCT DATE(last_login_at)) as active_days,
    MAX(last_login_at) as last_activity
FROM user_logins 
WHERE is_active = TRUE 
GROUP BY role;

-- ============================================
-- BULK OPERATIONS
-- ============================================

-- Make multiple users admins
UPDATE user_logins 
SET role = 'admin' 
WHERE email IN (
    'user1@example.com',
    'user2@example.com',
    'user3@example.com'
);

-- Deactivate multiple users
UPDATE user_logins 
SET is_active = FALSE 
WHERE email IN (
    'user1@example.com',
    'user2@example.com'
);

-- ============================================
-- TROUBLESHOOTING QUERIES
-- ============================================

-- Check for users with NULL role (shouldn't happen with DEFAULT)
SELECT email, role 
FROM user_logins 
WHERE role IS NULL;

-- Check for invalid roles
SELECT DISTINCT role 
FROM user_logins;

-- Verify all users have a valid role
SELECT COUNT(*) as total_users, 
       COUNT(CASE WHEN role IS NOT NULL THEN 1 END) as with_role
FROM user_logins;

-- Check if index was created
SELECT schemaname, tablename, indexname 
FROM pg_indexes 
WHERE tablename = 'user_logins' AND indexname LIKE '%role%';

-- ============================================
-- EXPORT USER DATA
-- ============================================

-- Export all users as CSV-like format
SELECT 
    email,
    full_name,
    registration_number,
    role,
    login_count,
    last_login_at,
    created_at
FROM user_logins 
WHERE is_active = TRUE
ORDER BY role DESC, email ASC;

-- ============================================
-- TESTING QUERIES
-- ============================================

-- Test if RLS policy works for admins
-- (Run as an admin user)
SELECT COUNT(*) 
FROM user_logins;

-- Test if RLS policy works for regular users
-- (Run as a regular user - should only see themselves)
SELECT email, role 
FROM user_logins 
WHERE email = current_user_email();

-- ============================================
-- CLEANUP (If needed)
-- ============================================

-- Drop the view (if needed)
DROP VIEW IF EXISTS users_with_roles;

-- Drop the role index (if needed)
DROP INDEX IF EXISTS idx_user_logins_role;

-- Remove role column (CAREFUL - destructive!)
-- ALTER TABLE user_logins DROP COLUMN role;

-- ============================================
-- NOTES
-- ============================================
/*
1. Always backup before major changes
2. Run STEP 1-4 first time only
3. Use STEP 5 to assign initial roles
4. Save and run verification queries to confirm
5. Keep useful queries handy for admin tasks
6. Use export queries for reporting
7. Check troubleshooting queries if something is wrong
*/
