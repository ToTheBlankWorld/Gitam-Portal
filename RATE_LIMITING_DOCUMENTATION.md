# Daily Rate Limiting Implementation - Student Data Searches

## 📋 Overview
Implemented a **database-backed** daily rate limiting system for student profile searches with automatic midnight UTC reset.

### Key Features
- **Regular Users**: 5 searches per day (stored in database)
- **Admins/Owners**: No limit (bypass enabled)
- **Automatic Midnight Reset**: Resets at UTC midnight automatically
- **Persistent Tracking**: Uses `daily_search_quotas` table for reliable tracking
- **Real-time Counter**: Shows current searches and reset time

## 🗄️ Database Schema

### New Table: `daily_search_quotas`
```sql
CREATE TABLE daily_search_quotas (
    id UUID PRIMARY KEY,
    user_email VARCHAR(255) UNIQUE NOT NULL,
    searches_today INTEGER DEFAULT 0,           -- Current count (0-5)
    reset_at TIMESTAMP NOT NULL,                 -- Next reset time (midnight UTC)
    last_search_at TIMESTAMP,                    -- Last search timestamp
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

**Columns:**
- `user_email`: User's email (unique per day)
- `searches_today`: Current search count (0-5 for regular users)
- `reset_at`: Timestamp of next midnight UTC reset
- `last_search_at`: When user last searched
- `created_at`: When quota was created
- `updated_at`: Last update time

**Indexes:**
- `idx_daily_quotas_email`: Fast user lookup
- `idx_daily_quotas_reset`: Fast reset time queries

## 📁 Files Created/Modified

### 1. New Migration: `supabase/migrations/10_create_daily_search_quotas.sql`
Creates the `daily_search_quotas` table with RLS policies.

**To apply migration:**
```bash
# Run in Supabase dashboard or using CLI
psql -h <supabase-host> -U postgres -d postgres -f supabase/migrations/10_create_daily_search_quotas.sql
```

### 2. Updated: `src/lib/rate-limit.ts`
Core rate limiting logic with database operations.

**Key Functions:**

#### `checkDailySearchLimit(userEmail: string)`
Checks if user can search:
- Fetches quota from database
- Auto-resets if `reset_at` timestamp has passed
- Returns `RateLimitCheckResult` with count and remaining searches
- Bypasses admins/owners

```typescript
const result = await checkDailySearchLimit("user@example.com");
// Returns:
// {
//   allowed: true,
//   count: 2,
//   limit: 5,
//   remaining: 3,
//   resetAt: "2026-02-21T00:00:00Z",
//   message: "You have 3 searches remaining today"
// }
```

#### `incrementSearchCount(userEmail: string)`
Increments counter after successful search:
- Called automatically after search is logged
- Checks if reset needed
- Updates `searches_today` and `last_search_at`
- Returns boolean success status

#### `getDailySearchStats(userEmail: string)`
Gets detailed quota info:
- Initializes quota if doesn't exist
- Returns count, limit, reset time

#### `resetUserQuota(userEmail: string)` (Admin Only)
Manually resets a user's quota:
- Sets `searches_today` to 0
- Sets new `reset_at` to next midnight UTC
- Used by admins to override limits

**Helper Function:**

#### `getNextResetTime()`
Calculates next midnight UTC:
```typescript
// If now is Feb 20 3:45 PM UTC
// Returns Feb 21 00:00:00 UTC
```

### 3. Updated: `src/app/api/student/search-history/route.ts`
Modified POST endpoint to increment quota after search.

**Changes:**
- Imports `incrementSearchCount` from rate-limit
- Calls `await incrementSearchCount(userEmail)` after successful search log
- Automatically updates database counter

### 4. Updated: `src/components/dashboard/student-profile-search.tsx`
Enhanced search UI with better rate limit display.

**New Features:**
- Shows reset time in UTC: "↻ Resets at 12:00 AM UTC"
- Displays "5/5" when limit reached
- Real-time counter refresh after each search
- Reset time updates automatically

### 5. New Admin API: `src/app/api/admin/search-quotas/route.ts`
Admin endpoints to view and manage quotas.

**Endpoints:**

#### `GET /api/admin/search-quotas`
View all user quotas (admin only).
```
Headers: x-user-email: admin@example.com
Response: { quotas: [...], count: 150 }
```

#### `POST /api/admin/search-quotas`
Reset a specific user's quota (admin only).
```
Headers: x-user-email: admin@example.com
Body: { user_email: "user@example.com" }
Response: { success: true, message: "Quota reset" }
```

#### `PATCH /api/admin/search-quotas?email=user@example.com`
Get specific user's quota details (admin only).

## 🔄 How Midnight Reset Works

### Automatic Reset Mechanism
1. **On Check**: When user tries to search, `checkDailySearchLimit()` is called
2. **Database Fetch**: Retrieves user's quota from `daily_search_quotas`
3. **Time Check**: Compares current time with `reset_at` timestamp
4. **If Expired**: 
   - Sets `searches_today = 0`
   - Sets new `reset_at = tomorrow midnight UTC`
   - Saves to database
5. **Result**: User gets fresh 5 searches

### Example Timeline
```
Feb 20, 2:30 AM UTC
├─ User searches (searches_today = 1, reset_at = Feb 21 00:00 UTC)

Feb 20, 11:59 PM UTC
├─ User searches (searches_today = 5, reset_at = Feb 21 00:00 UTC)
└─ Can't search anymore (limit reached)

Feb 21, 12:01 AM UTC
├─ User tries to search
├─ System checks reset_at (Feb 21 00:00 < current time)
├─ RESET: searches_today = 0, reset_at = Feb 22 00:00
└─ User can search again! (searches_today = 1)
```

### UTC-Based Consistency
- All times stored in UTC
- Reset happens at 00:00:00 UTC
- Works across all timezones
- No server timezone dependency

## 📊 Viewing Data in Supabase

### Check User's Current Quota
1. Open Supabase Dashboard
2. Go to **SQL Editor**
3. Run:
```sql
SELECT * FROM daily_search_quotas 
WHERE user_email = 'user@example.com';
```

### View All User Quotas Sorted by Searches
```sql
SELECT user_email, searches_today, reset_at, last_search_at 
FROM daily_search_quotas 
ORDER BY searches_today DESC;
```

### Find Users at Limit (5/5)
```sql
SELECT user_email, searches_today, reset_at 
FROM daily_search_quotas 
WHERE searches_today = 5
ORDER BY reset_at;
```

### Check Reset Times for Today
```sql
SELECT user_email, searches_today, reset_at 
FROM daily_search_quotas 
WHERE reset_at > NOW()
ORDER BY reset_at;
```

### Manually Reset a User's Quota
```sql
UPDATE daily_search_quotas 
SET searches_today = 0, reset_at = (NOW() AT TIME ZONE 'UTC')::DATE + INTERVAL '1 day'
WHERE user_email = 'user@example.com';
```

## 🧪 Testing Scenarios

### Scenario 1: Regular User Within Limit
```
1. User logs in (quota initialized: searches_today = 0, reset_at = tomorrow 00:00 UTC)
2. User searches (incremented to 1)
3. User searches (incremented to 2)
4. Expected: Can search, counter shows "2/5"
```

### Scenario 2: User at Limit
```
1. User makes 5 searches (searches_today = 5)
2. User tries 6th search
3. Expected: Search blocked, red warning, "5/5 - reset at 00:00 UTC"
```

### Scenario 3: Role Change from Owner to User
```
1. User has owner role (no limit enforced)
2. Role changed to user in database
3. Makes 5 searches (quota created, count = 5)
4. Try 6th search
5. Expected: Search blocked
```

### Scenario 4: Midnight Reset
```
1. User at limit on Feb 20, 11:59 PM UTC (searches_today = 5, reset_at = Feb 21 00:00 UTC)
2. At Feb 21, 12:01 AM UTC, user tries to search
3. System checks: NOW() > reset_at → AUTO-RESET
4. Expected: Quota reset, searches_today = 0, can search again
```

### Scenario 5: Admin Resets User Quota
```
1. Check database: user's searches_today = 5
2. Admin calls POST /api/admin/search-quotas with user_email
3. Expected: Quota in database reset to 0, reset_at = new midnight UTC
```

### Scenario 6: Database Unavailable
```
1. Supabase is down/unavailable
2. User tries to search
3. Expected: Error caught, search allowed (fail-safe)
```

## 🔒 Security

### Role-Based Bypass
- Admins/Owners: Bypassed in `incrementSearchCount()` and `checkDailySearchLimit()`
- Uses `getUserRole()` from roles.ts
- Checked at rate-limit utility level (server-side)

### Database Validation
- Email validation via headers
- RLS policies on `daily_search_quotas` table
- Admin-only endpoints check role before executing

### Error Handling
- Database errors logged but don't break functionality
- Fail-open design (allows search if system unavailable)
- Graceful fallbacks for role check failures

## ⚙️ Configuration

### Change Daily Limit
Edit in `src/lib/rate-limit.ts`:
```typescript
const DAILY_SEARCH_LIMIT = 5;  // Change this value
```

### Time Zone
All operations use **UTC** - no configuration needed.
Reset always happens at 00:00:00 UTC regardless of user's local timezone.

## 📈 Example API Responses

### Successful Check (Can Search)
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

### Limit Reached (Cannot Search)
```json
{
  "success": true,
  "allowed": false,
  "count": 5,
  "limit": 5,
  "remaining": 0,
  "resetAt": "2026-02-21T00:00:00.000Z",
  "message": "You've reached your daily limit of 5 searches. Try again tomorrow!"
}
```

### Admin User (No Limit)
```json
{
  "success": true,
  "allowed": true,
  "count": 0,
  "limit": 5,
  "remaining": 5,
  "message": "No limit for admins/owners"
}
```

## 🐛 Troubleshooting

### Migration Not Applied
**Error**: Table `daily_search_quotas` doesn't exist

**Solution**: 
1. Go to Supabase SQL Editor
2. Paste contents of `supabase/migrations/10_create_daily_search_quotas.sql`
3. Execute

### User Not Seeing Reset
**Issue**: Quota not resetting at midnight

**Debug**:
```sql
SELECT user_email, searches_today, reset_at, NOW() as current_time
FROM daily_search_quotas 
WHERE user_email = 'user@example.com';
```

If `reset_at > NOW()`, quota hasn't expired yet.

### Admin Can't View Quotas
**Error**: "Unauthorized - Admin access required"

**Check**:
1. Verify email in `x-user-email` header
2. Verify user's role in `users` table is "admin" or "owner"
3. Check role is lowercase in database

### Searches Still Counting After Limit
**Issue**: Counter keeps incrementing past 5

**Likely Cause**: Rate limit check on frontend returning `allowed: true`

**Debug**:
1. Check browser console for rate-limit API response
2. Verify `allowed: false` when count = 5
3. Restart page to refresh component

## 📝 Notes

- All search counts are per-user (isolated by email)
- Reset is automatic at midnight UTC (no admin action needed)
- Admins can manually reset via API if needed
- Search history retention (3 days) is separate from quotas
- No breaking changes to existing search functionality

## 🚀 Deployment

1. **Apply Migration**: Run migration file in Supabase SQL Editor
2. **Deploy Code**: Push changes to production
3. **Test**: Try searching with regular user account
4. **Verify**: Check Supabase database for quota records

## 🔮 Future Enhancements

1. **Quota Tiers**: Different limits for different user types
2. **Rolling Window**: 10 searches per hour (instead of daily)
3. **Search Quota Shop**: Users can buy additional searches
4. **Analytics Dashboard**: View popular searches, peak times
5. **Grace Period**: 1-hour grace period near midnight

