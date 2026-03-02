# Quick Setup Guide - Search History Feature

## 🚀 Quick Start (4 Steps)

### Step 1: Verify Database Migration
The `search_history` table should be created in InsForge with:
- UNIQUE constraint on (user_email, searched_reg_no) for deduplication
- Proper indexes for performance
- Row-level security (RLS) policies
- Auto-cleanup for 3-day retention

If not present, create it using InsForge admin console or apply the SQL schema.

### Step 2: Feature Automatically Works
No additional setup needed! When users view student profiles, searches are automatically logged:
- User email is captured from session
- Registration number is logged
- Student name is captured
- Timestamp is recorded
- Duplicates are prevented via upsert pattern

### Step 3: Access Admin Dashboard (For Admins/Owners)
Navigate the admin panel:
- Sidebar → History (or `/admin/search-logs-by-user`)
- View all users and their search logs
- Search by email or name
- Export to CSV
- Refresh to get latest data

### Step 4: Done! 
Your search history feature is fully operational with:
- ✅ Automatic logging on profile views
- ✅ Smart deduplication (no duplicate user-registration pairs)
- ✅ 3-day auto-cleanup via backend jobs
- ✅ Admin dashboard for monitoring
- ✅ Export functionality for analysis

## 📊 What Happens Automatically

```
User opens app
    ↓
User searches registration number → Views student profile
    ↓
/api/v2/student/profile endpoint is called
    ↓
Backend extracts user email from session
    ↓
Automatically calls: logSearchHistoryServer(email, regNo, name)
    ↓
PostgreSQL UPSERT pattern:
  • If (user_email, searched_reg_no) exists → Update timestamp (NO DUPLICATE)
  • If new combination → Insert new record
    ↓
Search record stored in database
    ↓
Records older than 3 days auto-deleted
```

## 🎯 For Users
Students using the app don't need to do anything. Searches are logged automatically when they view student profiles.

## 🎯 For Admins/Owners
Monitor search activity:
1. Go to `/admin/search-logs-by-user`
2. Search for specific users
3. Expand user card to see all searches
4. Export logs to CSV for analysis
5. Refresh button to reload latest data

## 🔍 How Deduplication Works

**Old Behavior:** If user searched same registration 3 times → 3 records in database  
**New Behavior:** If user searches same registration 3 times → 1 record with updated timestamp

Example:
```
Time 10:00 → User searches "2023001234" → Record created
Time 11:00 → User searches "2023001234" again → Timestamp updated (same record!)
Time 12:00 → User searches "2023001234" again → Timestamp updated (still same record!)
Database has: 1 record with timestamp = 12:00
```

## 📁 Key Files

- **Database:** 4 migration files (06-09) for schema, RLS, deduplication, constraints
- **Auto-logging:** `src/lib/search-history-server.ts` (upsert pattern)
- **Triggered by:** `src/app/api/v2/student/profile/route.ts`
- **Admin Dashboard:** `src/app/admin/search-logs-by-user/page.tsx`
- **Admin API:** `src/app/api/admin/search-history-by-user/route.ts`

## 🔐 Security Built-in

- ✅ Email extracted from authenticated session (Supabase)
- ✅ UNIQUE constraint prevents duplicate records
- ✅ Upsert pattern ensures data integrity
- ✅ Only auto-logs on authenticated profile views
- ✅ Admin dashboard requires owner role

## 📊 Database Schema

**Table:** `search_history`

```sql
CREATE TABLE search_history (
  id UUID PRIMARY KEY,
  user_email VARCHAR NOT NULL,
  searched_reg_no VARCHAR NOT NULL,
  searched_name VARCHAR,
  created_at TIMESTAMP,
  
  UNIQUE(user_email, searched_reg_no)  -- Prevents duplicates!
);
```

## ✨ Key Features

✅ **Zero Configuration** - Works out of the box  
✅ **Automatic Logging** - Searches logged on profile views  
✅ **Smart Deduplication** - Only 1 record per user-registration pair  
✅ **3-Day Cleanup** - Auto-deletes old records  
✅ **Admin Monitoring** - Dashboard to oversee all searches  
✅ **Export Feature** - Download logs as CSV  
✅ **Refresh Button** - Get latest data without page reload  
✅ **Session-Based** - Uses authenticated user email  

## 🚀 Test It Out

1. Go to `/dashboard` (or any page with profile search)
2. Search for a student registration number
3. View the profile
4. Go to `/admin/search-logs-by-user`
5. Your search should be logged and visible!

Try searching the same registration again - you'll see only 1 record with updated timestamp (no duplicates).

## 📚 For More Details

- **Full Documentation:** See `SEARCH_HISTORY_DOCUMENTATION.md`
- **API Details:** See API Endpoints section
- **Issues?** Check Troubleshooting in main documentation

## 🎉 Done!

Your search history system is now:
- **Automatic** - No manual setup needed
- **Smart** - Prevents duplicates intelligently  
- **Scalable** - Auto-cleanup prevents overflow
- **Monitored** - Admin dashboard for oversight
- **Secure** - Session-based authentication

Happy searching! 🚀
