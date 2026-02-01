-- Fix RLS policies for user_logins table
-- Service role should be able to bypass RLS

-- Drop existing policies
DROP POLICY IF EXISTS "Users can read their own login data" ON user_logins;
DROP POLICY IF EXISTS "Service role can write login data" ON user_logins;
DROP POLICY IF EXISTS "Service role can update login data" ON user_logins;

-- Disable RLS for now since we're using service role for all operations
-- Service role has full access regardless of RLS
ALTER TABLE user_logins DISABLE ROW LEVEL SECURITY;

-- Alternatively, if you want to keep RLS enabled, use these policies:
-- ALTER TABLE user_logins ENABLE ROW LEVEL SECURITY;

-- CREATE POLICY "Allow service role to do everything" ON user_logins
--     AS PERMISSIVE FOR ALL
--     USING (auth.uid() IS NOT NULL OR current_user_id() = 'service_role');

-- For now, let's just disable RLS and rely on service role authentication
