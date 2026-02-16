-- Add unique constraint to prevent duplicate searches
-- This ensures: same user + same reg no = no duplicates allowed

-- First, clean up any existing duplicates (keep only latest)
DELETE FROM search_history WHERE id NOT IN (
    SELECT DISTINCT ON (user_email, searched_reg_no) id
    FROM search_history
    ORDER BY user_email, searched_reg_no, created_at DESC
);

-- Then add unique constraint
ALTER TABLE search_history 
DROP CONSTRAINT IF EXISTS unique_user_reg_no;

ALTER TABLE search_history 
ADD CONSTRAINT unique_user_reg_no UNIQUE (user_email, searched_reg_no);

-- Now whenever someone searches same reg no, it will update the timestamp instead
