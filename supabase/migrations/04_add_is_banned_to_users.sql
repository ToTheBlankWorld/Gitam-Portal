-- Add is_banned column to users table
ALTER TABLE users ADD COLUMN is_banned BOOLEAN DEFAULT FALSE;

-- Create index for ban status for faster queries
CREATE INDEX idx_users_is_banned ON users(is_banned);

-- Add comment for documentation
COMMENT ON COLUMN users.is_banned IS 'Whether the user has been banned by an owner';
