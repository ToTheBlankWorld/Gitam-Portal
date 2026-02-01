-- Add role-based access control to user_logins table
-- Roles: 'user' (default), 'admin', 'owner'

-- Add role column to user_logins table
ALTER TABLE user_logins
ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'owner'));

-- Create index for faster role lookups
CREATE INDEX IF NOT EXISTS idx_user_logins_role ON user_logins(role);

-- Create a view for easier role-based queries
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

-- Update RLS policies to consider roles
CREATE POLICY "Users can read their own data or admins can read all" ON user_logins
    FOR SELECT USING (
        auth.jwt()->>'email' = email 
        OR (auth.jwt()->>'email' IN (SELECT email FROM user_logins WHERE role IN ('admin', 'owner')))
    );
