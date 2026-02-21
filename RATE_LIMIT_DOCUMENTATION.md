# Rate Limiting System Documentation

## Overview

The GITAM Repo Website implements a **5 searches per day** rate limiting system for regular users, with unlimited access for admins and owners. The quota automatically resets at **midnight Indian Standard Time (IST, UTC+5:30)**.

## How It Works

### User Types

1. **Regular Users** (role = `user`)
   - **Limit**: 5 student profile searches per day
   - **Reset**: Automatic at 00:00 IST daily
   - **Block Message**: Shows warning when limit reached

2. **Admins** (role = `admin`)
   - **Limit**: Unlimited searches
   - **No tracking** required

3. **Owners** (role = `owner`)
   - **Limit**: Unlimited searches
   - **No tracking** required

### Daily Reset Mechanism

- **Timezone**: Indian Standard Time (IST, UTC+5:30)
- **Reset Time**: 00:00 IST every day (midnight)
- **Implementation**: Automatic row deletion in database
- **User Experience**: Transparent - no manual action needed

**Example Timeline:**
```
Feb 21, 13:26 IST → User searches (quota created, reset_at = Feb 22, 00:00 IST)
Feb 21, 23:59 IST → User searches 4 more times (total: 5/5)
Feb 22, 00:00 IST → Quota row auto-deletes
Feb 22, 00:01 IST → User's first search creates new quota (1/5)
```

## Database Schema

### Table: `daily_search_quotas`

```sql
CREATE TABLE daily_search_quotas (
    id UUID PRIMARY KEY,
    user_email VARCHAR(255) UNIQUE NOT NULL,
    searches_today INT DEFAULT 0,
    reset_at TIMESTAMP NOT NULL,
    last_search_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

**Columns:**
- `id`: Unique identifier (UUID)
- `user_email`: Email of the user (must be unique - one quota per user)
- `searches_today`: Current search count (0-5)
- `reset_at`: When this quota expires (next midnight IST)
- `last_search_at`: Timestamp of the most recent search
- `created_at`: When the quota row was created
- `updated_at`: When the quota was last updated

**Indexes:**
- `idx_daily_quotas_email`: For fast user lookup
- `idx_daily_quotas_reset_at`: For efficient cleanup at midnight

## API Endpoints

### Check Rate Limit

**Endpoint:** `GET /api/student/rate-limit`

**Headers:**
```
x-user-email: user@example.com
```

**Response:**
```json
{
  "success": true,
  "allowed": true,
  "count": 3,
  "limit": 5,
  "remaining": 2,
  "resetAt": "2026-02-22T00:00:00.000Z",
  "message": "You have 2 searches remaining today"
}
```

**Error Response (Limit Exceeded):**
```json
{
  "success": true,
  "allowed": false,
  "count": 5,
  "limit": 5,
  "remaining": 0,
  "resetAt": "2026-02-22T00:00:00.000Z",
  "message": "Daily limit reached. Try again tomorrow!"
}
```

### Get Statistics

**Endpoint:** `POST /api/student/rate-limit`

**Headers:**
```
x-user-email: user@example.com
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "limit": 5,
  "remaining": 2,
  "resetAt": "2026-02-22T00:00:00.000Z",
  "percentage": 60
}
```

## User Experience

### Before Reaching Limit

User sees:
- ✅ Search results display normally
- 📊 Remaining searches counter: "You have 2 searches remaining"
- Green/normal UI theme

### At Limit (5/5)

User attempts 6th search:
- ⚠️ Warning banner appears: "Daily limit reached. Try again tomorrow!"
- 🚫 Search is blocked, no results shown
- 📅 Reset time displayed: "Searches reset at 00:00 IST"

### After Midnight Reset

- ✅ Counter resets to 0/5
- 🔄 User can search again
- 📊 Fresh quota created automatically

## Code Flow

### Search Initiated

```
User searches for student profile
    ↓
GET /api/student/profile?regdno=XXXX
    ↓
checkDailySearchLimit(userEmail)
    ├─ Check user role
    ├─ For admins/owners: return { allowed: true }
    └─ For regular users:
        ├─ Delete expired quotas from DB
        ├─ Fetch user's current quota
        ├─ If not found: create new quota with count=0
        └─ Check: count < 5 ? allowed = true : false
    ↓
IF allowed:
    ├─ Log search to search_history table
    ├─ incrementSearchCount(userEmail)
    │   ├─ Fetch quota
    │   ├─ Increment searches_today count
    │   ├─ Update last_search_at timestamp
    │   └─ Update updated_at timestamp
    └─ Return profile data
ELSE:
    └─ Return 429 error with warning message
```

## Configuration

### Limit Value

The daily limit is hardcoded to **5 searches**. To change it:

**File:** `src/lib/rate-limit.ts`
```typescript
const DAILY_LIMIT = 5;  // Change this value
```

Then redeploy the application.

### Timezone

Currently set to **IST (Indian Standard Time, UTC+5:30)**

**File:** `src/lib/rate-limit.ts`
```typescript
const IST_OFFSET = 5.5 * 60 * 60 * 1000; // UTC+5:30

function getNextResetTimeIST(): Date {
  // Calculates next midnight in IST
  // ...
}
```

To change timezone:
1. Update `IST_OFFSET` to desired timezone offset
2. Update function name and comments
3. Update SQL migration file

## Installation & Setup

### Step 1: Run Database Migration

Go to **Supabase > SQL Editor** and run:

```sql
-- Copy entire content from:
-- supabase/migrations/13_fresh_daily_quotas_table.sql
```

This will:
- ✅ Create `daily_search_quotas` table
- ✅ Set up RLS policies
- ✅ Add cleanup function
- ✅ Create indexes

### Step 2: Replace Rate Limit Code

The rate limit code is already updated in:
- `src/lib/rate-limit.ts` - Main logic (IST timezone enabled)

No additional code changes needed if you're using the provided files.

### Step 3: Verify Installation

1. **Check table exists:**
   ```sql
   SELECT * FROM daily_search_quotas LIMIT 1;
   ```

2. **Do a test search:**
   - Set counter to 0 manually
   - Search once → should show 1
   - Search 5 times total → should block 6th search

3. **Check logs:**
   ```
   [Rate Limit] Checking quota for user@email.com
   [Rate Limit] Found existing quota: 1/5
   [Rate Limit INCREMENT] Incremented to 2
   ```

## Testing Checklist

- [ ] Search works (allowed < 5)
- [ ] Counter increments by 1 per search
- [ ] 6th search is blocked with warning
- [ ] Error message shows correct reset time
- [ ] Admin can search unlimited times
- [ ] Owner can search unlimited times
- [ ] Database cleanup function exists
- [ ] Timezone is IST (UTC+5:30)
- [ ] Quota resets at 00:00 IST

## Troubleshooting

### Issue: Searches always blocked (0/5)

**Cause:** RLS policy blocking access

**Fix:**
```sql
-- Check RLS policies
SELECT * FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'daily_search_quotas';

-- Verify service role policy exists
```

### Issue: Counter always stays at 0

**Cause:** Increment not working or quota not found

**Check:**
1. Database permissions: `SELECT * FROM daily_search_quotas WHERE user_email = 'test@email.com'`
2. Service role key is valid
3. User email is being passed correctly

### Issue: Counter resets at wrong time

**Cause:** Timezone offset incorrect

**Fix:**
1. Verify IST offset: `5.5 * 60 * 60 * 1000`
2. Check server timezone settings
3. Verify database timezone is UTC

## Performance Considerations

- **Cleanup Query**: Runs on every rate limit check (< 1ms)
- **Quotas**: Indexed by user email for O(1) lookup
- **Cache**: No caching (always fresh from DB)
- **Database Load**: Minimal - only one row per active user per day

## Security

- ✅ RLS enabled on table
- ✅ Service role used for backend operations
- ✅ User email validation
- ✅ Rate limit check before search
- ✅ No direct user access to quota table

## Future Enhancements

1. **Per-role limits**: Different limits for different user roles
2. **Time-based quotas**: Progressive limits (more searches in evening)
3. **Quota analytics**: Track which users hit limits
4. **Manual reset**: Admin endpoint to reset user quota
5. **Custom messages**: Configurable limit warning messages
6. **Soft limit**: Show warning before limit (at 4/5)

## Related Documentation

- [SEARCH_HISTORY_DOCUMENTATION.md](./SEARCH_HISTORY_DOCUMENTATION.md) - Search logging
- [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) - Database setup
- [README.md](./README.md) - Project overview
