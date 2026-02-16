-- Clean up duplicate search history records
-- Keep only the latest search for each (user_email, searched_reg_no) combination
-- Purpose: Remove duplicates where same user searched same registration number multiple times

-- Delete older duplicates, keeping only the most recent search
DELETE FROM search_history WHERE id NOT IN (
    SELECT DISTINCT ON (user_email, searched_reg_no) id
    FROM search_history
    ORDER BY user_email, searched_reg_no, created_at DESC
);

-- Result: Each (user_email, searched_reg_no) pair appears only once with the latest timestamp
-- Different reg nos from same user = multiple records (a user can search many different students)-- This ensures each user-registration combination appears only once with the latest timestamp
