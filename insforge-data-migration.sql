-- =============================================================================
-- InsForge Data Migration from Supabase
-- =============================================================================
-- This script imports all data from Supabase tables into InsForge
-- Execute this in InsForge SQL Editor

-- SECTION 1: Server Settings (3 rows)
-- =============================================================================
INSERT INTO "public"."server_settings" ("id", "key", "value", "description", "updated_by", "updated_at", "created_at") VALUES 
('64184c1c-8f69-4c0a-b82d-ac4f02c23f97', 'rate_limit_enabled', 'true', 'Enable/disable daily search rate limiting', 'nmanda2@gitam.in', '2026-03-02 09:00:10.222', '2026-02-21 06:55:25.932867'), 
('6a5b0661-5d3e-430d-b3d6-edfd5b1e851d', 'server_enabled', 'true', 'Global server on/off toggle for all users', 'nmanda2@gitam.in', '2026-02-27 07:34:18.172', '2026-02-11 09:19:51.576548'), 
('cae07433-acb4-43c7-9f13-ae23eee5f8c7', 'server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom message displayed when server is offline', 'nmanda2@gitam.in', '2026-02-27 07:34:18.453', '2026-02-11 10:03:54.05551');

-- SECTION 2: Daily Search Quotas (1 row)
-- =============================================================================
INSERT INTO "public"."daily_search_quotas" ("id", "user_email", "searches_today", "reset_at", "last_search_at", "created_at", "updated_at") VALUES 
('fdba077b-4ec1-46c0-b130-412ddba404e5', 'dgolugu2@student.gitam.edu', '2', '2026-03-02 18:30:00', '2026-03-02 09:00:59.717', '2026-03-02 09:00:43.416729', '2026-03-02 09:00:59.717');

-- SECTION 3: Search History (Large dataset - 195+ rows)
-- =============================================================================
-- Note: This is the search history data from your Supabase export
-- It contains all student search records with timestamps

-- IMPORTANT: Run this in InsForge SQL Editor. The search_history data is too large
-- to include in this single file. Please use your original search_history_rows.sql file

-- SECTION 4: Users (Large dataset - 558+ rows)
-- =============================================================================
-- Note: This contains all user records with authentication data
-- Please use your original users_rows.sql file for the complete user data

-- =============================================================================
-- INSTRUCTIONS FOR IMPORT:
-- =============================================================================
-- 1. Go to InsForge Dashboard → Your Project → SQL Editor
-- 2. First, run SECTION 1 (Server Settings) - 3 rows
-- 3. Then run SECTION 2 (Daily Search Quotas) - 1 row
-- 4. For SECTION 3 (Search History), copy the entire contents of search_history_rows.sql
-- 5. For SECTION 4 (Users), copy the entire contents of users_rows.sql
-- 6. Execute each section separately and wait for success confirmation

-- =============================================================================
-- VERIFY IMPORTS:
-- =============================================================================
-- After running all imports, verify the data:

SELECT COUNT(*) as server_settings_count FROM "public"."server_settings";
-- Expected: 3 rows

SELECT COUNT(*) as daily_quotas_count FROM "public"."daily_search_quotas";
-- Expected: 1 row

SELECT COUNT(*) as search_history_count FROM "public"."search_history";
-- Expected: 195+ rows (from your export)

SELECT COUNT(*) as users_count FROM "public"."users";
-- Expected: 558+ rows (from your export)

-- =============================================================================
-- View sample data:
-- =============================================================================
SELECT * FROM "public"."server_settings" LIMIT 5;
SELECT * FROM "public"."daily_search_quotas" LIMIT 5;
SELECT * FROM "public"."search_history" LIMIT 5;
SELECT * FROM "public"."users" LIMIT 5;
