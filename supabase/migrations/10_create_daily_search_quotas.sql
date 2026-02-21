-- Create daily_search_quotas table to track and enforce daily search limits
-- This table stores user's daily search quota with automatic midnight UTC reset

CREATE TABLE daily_search_quotas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email VARCHAR(255) UNIQUE NOT NULL,
    searches_today INTEGER DEFAULT 0,
    reset_at TIMESTAMP NOT NULL,
    last_search_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for faster queries
CREATE INDEX idx_daily_quotas_email ON daily_search_quotas(user_email);
CREATE INDEX idx_daily_quotas_reset ON daily_search_quotas(reset_at);

-- Enable Row Level Security
ALTER TABLE daily_search_quotas ENABLE ROW LEVEL SECURITY;

-- Create permissive policy that allows all operations
-- Service role can bypass this, authenticated users can also access
CREATE POLICY "allow_all_operations" ON daily_search_quotas
    FOR ALL USING (true) WITH CHECK (true);
