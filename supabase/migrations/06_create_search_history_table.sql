-- Create search_history table for tracking searched registration numbers
CREATE TABLE IF NOT EXISTS search_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email VARCHAR(255) NOT NULL,
    searched_reg_no VARCHAR(20) NOT NULL,
    searched_name VARCHAR(255), -- Optional: store the name of the searched student for reference
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_search_history_email ON search_history(user_email);
CREATE INDEX IF NOT EXISTS idx_search_history_reg_no ON search_history(searched_reg_no);
CREATE INDEX IF NOT EXISTS idx_search_history_created_at ON search_history(created_at);
CREATE INDEX IF NOT EXISTS idx_search_history_email_created_at ON search_history(user_email, created_at DESC);

-- Enable RLS
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;

-- Policy to allow users to view only their own search history (optional security)
CREATE POLICY "users_can_view_own_search_history" ON search_history
    FOR SELECT USING (user_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Policy to allow inserting search history
CREATE POLICY "allow_insert_search_history" ON search_history
    FOR INSERT WITH CHECK (true);
