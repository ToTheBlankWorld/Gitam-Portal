# Rate Limiting Setup & Testing Guide

## 🚀 Quick Setup

### Step 1: Apply Database Migration

1. **Open Supabase Dashboard**
   - Go to https://app.supabase.com
   - Select your project

2. **Go to SQL Editor**
   - Click "SQL Editor" in left sidebar
   - Create new query

3. **Apply Migration**
   - Copy contents of `supabase/migrations/10_create_daily_search_quotas.sql`
   - Paste into SQL Editor
   - Click "Run"
   - You should see: `Success - no rows returned`

### Step 2: Verify Table Creation

Run this query to confirm table exists:
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'daily_search_quotas'
ORDER BY ordinal_position;
```

Expected output:
```
id              | uuid              | no
user_email      | character varying | no
searches_today  | integer           | yes
reset_at        | timestamp         | no
last_search_at  | timestamp         | yes
created_at      | timestamp         | yes
updated_at      | timestamp         | yes
```

### Step 3: Deploy App

The code is ready - just deploy:
```bash
git add -A
git commit -m "feat: Database-backed rate limiting with midnight UTC reset"
git push origin main
```

## 🧪 Testing in Browser

### Test 1: Check Quota Creation

**Action:**
1. Log in as a regular user (non-admin)
2. Navigate to student search page
3. Make 1 search

**Check in Supabase:**
```sql
SELECT * FROM daily_search_quotas 
WHERE user_email = 'your-email@example.com';
```

**Expected:**
- Row created with `searches_today = 1`
- `reset_at` = next day's midnight UTC
- `last_search_at` = now

### Test 2: Count Increments

**Action:**
1. Make second search
2. Check database again

**Expected:**
```sql
SELECT searches_today FROM daily_search_quotas 
WHERE user_email = 'your-email@example.com';
-- Should return: 2
```

### Test 3: Reaching Limit

**Action:**
1. Make searches until count = 5
2. Try 6th search

**Expected UI:**
- Red warning banner appears
- Shows: "Daily Limit Reached (5/5)"
- Reset time displayed: "Resets at 12:00 AM UTC"
- Search button disabled
- Input field disabled

**Expected Database:**
```sql
SELECT searches_today FROM daily_search_quotas 
WHERE user_email = 'your-email@example.com';
-- Returns: 5
```

### Test 4: admin/owner Bypass

**Action:**
1. Change user role from "user" to "owner" in Supabase users table
2. Refresh page
3. Try to search unlimited times

**Expected:**
- No warning appears
- No limit enforced
- Can search as many times as you want
- Counter shows: "No limit for admins/owners"

### Test 5: Manual Reset via API

**Using REST Client (e.g., Postman):**

```
POST http://localhost:3000/api/admin/search-quotas
Headers:
  x-user-email: admin@example.com
  Content-Type: application/json

Body:
  {
    "user_email": "user@example.com"
  }
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Quota reset for user@example.com"
}
```

**Check Database:**
```sql
SELECT searches_today, reset_at FROM daily_search_quotas 
WHERE user_email = 'user@example.com';
-- Should show: searches_today = 0, reset_at = tomorrow's midnight
```

### Test 6: View All Quotas (Admin)

```
GET http://localhost:3000/api/admin/search-quotas
Headers:
  x-user-email: admin@example.com
```

**Expected Response:**
```json
{
  "success": true,
  "count": 5,
  "quotas": [
    {
      "user_email": "user1@example.com",
      "searches_today": 5,
      "reset_at": "2026-02-21T00:00:00Z",
      "last_search_at": "2026-02-20T14:35:00Z"
    },
    ...
  ]
}
```

## 🗂️ Supabase Queries

### View User's Current Quota
```sql
SELECT user_email, searches_today, reset_at, last_search_at 
FROM daily_search_quotas 
WHERE user_email = 'user@example.com';
```

### View All Users at Limit
```sql
SELECT user_email, searches_today, reset_at 
FROM daily_search_quotas 
WHERE searches_today = 5
ORDER BY reset_at;
```

### View Users About to Reset
```sql
SELECT user_email, searches_today, 
       (reset_at - NOW()) as time_until_reset
FROM daily_search_quotas 
WHERE reset_at < (NOW() + INTERVAL '1 hour')
ORDER BY reset_at;
```

### Manually Reset a User
```sql
UPDATE daily_search_quotas 
SET searches_today = 0, 
    reset_at = (NOW() AT TIME ZONE 'UTC')::DATE + INTERVAL '1 day'
WHERE user_email = 'user@example.com';
```

### Delete a User's Quota (Rare)
```sql
DELETE FROM daily_search_quotas 
WHERE user_email = 'user@example.com';
-- Next search will recreate it
```

## 🔍 Debugging

### Check Rate Limit Check Response

Open browser Developer Tools (F12) → Network tab

1. Make a search
2. Look for request to `/api/student/rate-limit`
3. Check Response tab

Should show:
```json
{
  "success": true,
  "allowed": true,
  "count": 2,
  "limit": 5,
  "remaining": 3,
  "resetAt": "2026-02-21T00:00:00.000Z",
  "message": "You have 3 searches remaining today"
}
```

### Check Search History Log

Look for `/api/student/search-history` POST request:

Response should show:
```json
{
  "success": true,
  "message": "Search logged successfully"
}
```

Then check database:
```sql
SELECT searched_reg_no, user_email, created_at 
FROM search_history 
ORDER BY created_at DESC 
LIMIT 5;
```

### Check Browser Console

Look for rate limit debug logs:
```
[Rate Limit] Checking limit for user@example.com
[Rate Limit] Incremented search count for user@example.com to 3
```

## 📊 Common Issues & Fixes

### Issue 1: Migration Not Applied
**Error**: `Table "daily_search_quotas" does not exist`

**Fix**:
1. Go to Supabase SQL Editor
2. Copy migration file contents
3. Paste and run
4. Refresh app

### Issue 2: Role Check Failing
**Problem**: Admins still seeing rate limit

**Check**:
```sql
SELECT email, role FROM users WHERE email = 'admin@example.com';
```

Make sure:
- Role is exactly "admin" or "owner" (case-sensitive, lowercase)
- Email matches in header

### Issue 3: Quota Not Incrementing
**Problem**: Searched 6 times but counter still shows 5

**Debug**:
```sql
SELECT COUNT(*) FROM search_history 
WHERE user_email = 'your-email@example.com'
AND created_at > NOW() - INTERVAL '1 day';

SELECT searches_today FROM daily_search_quotas 
WHERE user_email = 'your-email@example.com';
```

If counts don't match, manually sync:
```sql
UPDATE daily_search_quotas 
SET searches_today = (
  SELECT COUNT(*) FROM search_history 
  WHERE user_email = 'your-email@example.com'
  AND created_at >= (reset_at - INTERVAL '1 day')
)
WHERE user_email = 'your-email@example.com';
```

### Issue 4: Quota Not Resetting at Midnight
**Problem**: Still limited after midnight UTC

**Check**:
```sql
SELECT user_email, reset_at, 
       CASE WHEN reset_at < NOW() THEN 'SHOULD_RESET' 
            ELSE 'NOT_YET' END as status
FROM daily_search_quotas 
WHERE user_email = 'your-email@example.com';
```

Reset happens when:
1. User makes next search after midnight UTC
2. Manual reset via admin API

To force reset:
```sql
UPDATE daily_search_quotas 
SET searches_today = 0, reset_at = (NOW() AT TIME ZONE 'UTC')::DATE + INTERVAL '1 day'
WHERE user_email = 'your-email@example.com';
```

## ✅ Verification Checklist

- [ ] Migration applied in Supabase
- [ ] Table `daily_search_quotas` exists
- [ ] Role column in `users` table is correct (admin/owner/user)
- [ ] Regular user can search up to 5 times
- [ ] 6th search is blocked
- [ ] Red warning shows when limit reached
- [ ] Reset time displays correctly
- [ ] Admin/owner role bypasses limit
- [ ] Database counter increments correctly
- [ ] Reset happens automatically at midnight UTC

## 📞 Support

If you encounter issues:

1. Check Supabase logs: Dashboard → SQL Editor → View recent queries
2. Check browser console for errors
3. Verify all files modified correctly
4. Check network requests in DevTools
