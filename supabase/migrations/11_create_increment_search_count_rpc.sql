-- Create RPC function to atomically increment search count
-- This ensures thread-safe increment without race conditions

CREATE OR REPLACE FUNCTION increment_search_count(
  p_user_email VARCHAR(255),
  p_last_search_at TIMESTAMP
)
RETURNS TABLE(searches_today INTEGER, reset_at TIMESTAMP) AS $$
BEGIN
  RETURN QUERY
  UPDATE daily_search_quotas
  SET 
    searches_today = searches_today + 1,
    last_search_at = p_last_search_at,
    updated_at = NOW()
  WHERE user_email = p_user_email
  RETURNING daily_search_quotas.searches_today, daily_search_quotas.reset_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION increment_search_count(VARCHAR, TIMESTAMP) TO authenticated;

-- Grant execute permission to service_role
GRANT EXECUTE ON FUNCTION increment_search_count(VARCHAR, TIMESTAMP) TO service_role;
