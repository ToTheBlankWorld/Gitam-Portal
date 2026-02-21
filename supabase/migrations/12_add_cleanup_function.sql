-- Create a function to cleanup expired daily quotas at midnight
CREATE OR REPLACE FUNCTION cleanup_expired_quotas()
RETURNS void AS $$
BEGIN
  -- Delete all quotas where reset_at has passed (quota is expired)
  DELETE FROM daily_search_quotas
  WHERE reset_at <= NOW();
  
  RAISE NOTICE 'Deleted expired quotas. Deleted % rows', FOUND;
END;
$$ LANGUAGE plpgsql;

-- NOTE: In production, you should call this function with a cron job or scheduled task
-- For now, it will be called manually or via the application
-- Example cron job (using pg_cron extension if available):
-- SELECT cron.schedule('cleanup_quotas', '0 0 * * *', 'SELECT cleanup_expired_quotas()');
