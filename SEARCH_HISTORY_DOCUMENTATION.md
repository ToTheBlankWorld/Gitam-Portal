# Search History Feature Documentation

## Overview

A comprehensive search history logging system that tracks registration numbers searched by users in the Gitam Repo application. The system automatically maintains search history for the last 3 days and cleans up older records to prevent database overflow.

## Features

✅ **Automatic Search Logging** - Searches are logged automatically when user views student profiles  
✅ **Smart Deduplication** - Only one record per user-registration combination (using upsert pattern)  
✅ **3-Day Data Retention** - Keeps search records for exactly 3 days  
✅ **Auto Cleanup** - Old records (>3 days) are automatically deleted  
✅ **User-Specific History** - Each user has their own search history  
✅ **Admin Dashboard** - View all search logs grouped by user with expandable details  
✅ **Export Functionality** - Export search logs to CSV for analysis  
✅ **Search Statistics** - View total searches per user with timestamps  
✅ **Clear All Logs** - Admin can wipe all search logs for all users in one click (with confirmation dialog)

## How It Works

### Automatic Logging
When a user views a student profile via `/api/v2/student/profile`, the system automatically logs:
- User's email address
- Registration number searched
- Student's name (from profile data)
- Timestamp

### Deduplication Strategy
Uses PostgreSQL **UPSERT** pattern with a **UNIQUE constraint** on `(user_email, searched_reg_no)`:
- If user searches the same registration again → timestamp is updated (no duplicate)
- If user searches a new registration → new record is created
- Result: Exactly one record per user-registration pair with current timestamp

### Auto-Cleanup
Automatically deletes records older than 3 days when:
- User fetches their search history
- Search data is accessed via admin panel
- Triggered by database trigger on query execution

## Database Schema

### Table: `search_history`

```sql
CREATE TABLE search_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_email VARCHAR(255) NOT NULL,
    searched_reg_no VARCHAR(20) NOT NULL,
    searched_name VARCHAR(255),  -- Optional: store student name
    created_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint prevents duplicate user-registration pairs
    UNIQUE(user_email, searched_reg_no)
);
```

**Key Features:**
- **UNIQUE constraint** on `(user_email, searched_reg_no)` ensures exactly one record per user-registration combination
- Uses **UPSERT pattern** - if pair exists, update timestamp; otherwise insert new
- Auto-cleanup removes records older than 3 days

**Indexes:**
- `idx_search_history_email` - for user-specific queries
- `idx_search_history_reg_no` - for finding all searches of a specific student
- `idx_search_history_created_at` - for cleanup queries
- `idx_search_history_email_created_at` - for efficient user history retrieval

## API Endpoints

### Automatic Logging (Primary Method)

Searches are automatically logged when users view student profiles via:
```
GET /api/v2/student/profile?regdno={registration_number}
```

**How it works:**
1. User views a student profile
2. Backend extracts user email from session
3. System calls `logSearchHistoryServer()` to upsert search record
4. Duplicate user-registration combinations update timestamp instead of creating new record
5. Records older than 3 days are auto-deleted

**Headers (included in session):**
```
Authorization: Bearer {user_session}
```

**Automatic Capture:**
- User email from session
- Registration number from request
- Student name from profile data
- Timestamp (current server time)

### Admin API

#### `GET /api/admin/search-history-by-user`

Fetch all search logs grouped by user with aggregated statistics.

**Headers (requires admin/owner role):**
```
Authorization: Bearer {admin_session}
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "user_email": "user@gitam.in",
      "full_name": "John Doe",
      "search_count": 5,
      "last_search": "2026-02-16T10:30:00Z",
      "searches": [
        {
          "searched_reg_no": "2021012345",
          "searched_name": "Jane Smith",
          "created_at": "2026-02-16T10:30:00Z"
        }
      ]
    }
  ]
}
```

**Features:**
- Aggregates searches by user email and full name
- Shows search count per user
- Lists all individual searches with timestamps
- Used by admin panel for monitoring

### Legacy Endpoints (Manual Logging - Deprecated)

#### `GET /api/student/search-history`

Fetch user's search history (maintained for backward compatibility).

**Headers:**
```
x-user-email: user@example.com
```

**Response:**
```json
{
  "success": true,
  "searchHistory": [
    {
      "id": "uuid",
      "user_email": "user@example.com",
      "searched_reg_no": "221CS123",
      "searched_name": "John Doe",
      "created_at": "2026-02-16T10:30:00Z"
    }
  ],
  "count": 5
}
```

**Note:** This endpoint is for manual queries only. Primary logging happens automatically via `/api/v2/student/profile`.

## Server-Side Logging Function

### `logSearchHistoryServer()`

**File:** `src/lib/search-history-server.ts`

Server-side function that handles logging with automatic deduplication:

```typescript
import { logSearchHistoryServer } from "@/lib/search-history-server";

// Called automatically from /api/v2/student/profile
await logSearchHistoryServer(
  userEmail: string,
  searchedRegNo: string,
  searchedName: string
);
```

**How it works:**
1. Validates user email format
2. Uses PostgreSQL UPSERT pattern
3. Inserts new record if this is first search of this registration
4. Updates timestamp if already searched (no duplicate created)
5. Leverages UNIQUE constraint for database-level enforcement

**Example in API Route:**
```typescript
// In /api/v2/student/profile
const userEmail = session?.user?.email;
if (userEmail) {
  // Auto-log the search in background
  await logSearchHistoryServer(userEmail, regdno, studentData.name);
}
```

## Utility Functions

### Client-Side Utilities: `src/lib/search-history.ts`

```typescript
// Log a search (deprecated - use server-side logging instead)
logSearchHistory(searchedRegNo: string, searchedName?: string)

// Fetch search history
getSearchHistory(): Promise<SearchHistoryRecord[]>

// Clear all history
clearSearchHistory(): Promise<boolean>

// Get unique searched reg nos
getUniqueSearchedRegNos(): Promise<string[]>

// Get search statistics
getSearchStats(): Promise<SearchStats>
```

**Note:** For new features, prefer server-side `logSearchHistoryServer()` which handles deduplication automatically.

## React Hook

### `useSearchHistory()`

```typescript
import { useSearchHistory } from "@/hooks/use-search-history";

export function MyComponent() {
  const { history, stats, loading, logSearch, clear } = useSearchHistory();

  const handleSearch = async () => {
    await logSearch("221CS123", "John Doe");
  };

  return (
    <div>
      <button onClick={handleSearch}>Log Search</button>
      <p>Total searches: {stats?.totalSearches}</p>
    </div>
  );
}
```

## Components

### 1. Admin Search Logs Dashboard

Displays all search logs grouped by user with expandable details (requires admin/owner role).

**Location:** `/admin/search-logs-by-user`

**Features:**
- List all users with their profiles
- View user email and full name
- Expandable to show total searches
- Detailed search history for each user with timestamps
- **Search** by email or name
- **Export to CSV** for analysis
- **Refresh** button to reload latest data from database

**Usage:**
Navigate to `/admin/search-logs-by-user` in admin panel. The sidebar shows "History" link.

**UI Components:**
- User cards with avatar placeholders
- Expandable sections using Framer Motion animations
- Search input for filtering
- CSV export button with download
- Refresh button with RefreshCw icon

### 2. StudentProfileSearch

A complete search interface component for finding and displaying student profiles.

```typescript
import { StudentProfileSearch } from "@/components/dashboard/student-profile-search";

export default function SearchPage() {
  return <StudentProfileSearch />;
}
```

**Features:**
- Search bar for registration numbers
- Automatic search history logging (via /api/v2/student/profile)
- Student profile display with photo
- Error handling
- Loading states
- Toast notifications for success/errors

### 3. SearchHistoryPanel

Displays the user's recent search history with statistics.

```typescript
import { SearchHistoryPanel } from "@/components/dashboard/search-history-panel";

export default function Dashboard() {
  return (
    <div>
      <SearchHistoryPanel />
    </div>
  );
}
```

**Features:**
- View all searches from last 3 days
- Formatted timestamps (e.g., "6 hours ago")
- Animated list
- Student names from search history

## Integration Examples

### Example 1: How Logging Works (Automatic)

When a user views a student profile:

```
User searches registration number → 
Profile loaded from /api/v2/student/profile → 
Backend extracts user email from session → 
logSearchHistoryServer() inserts/updates record → 
Deduplication via UNIQUE constraint (user_email, searched_reg_no)
```

No additional code needed - logging is automatic!

### Example 2: Admin Dashboard Access

As an admin/owner, navigate to:
- Sidebar → History
- Or URL: `/admin/search-logs-by-user`

Features available:
1. **Search:** Filter users by email or name
2. **Export:** Download search logs as CSV
3. **Refresh:** Reload latest data from database
4. **Expand:** Click user card to see detailed search history
5. **View:** See email, full name, total searches, and all searched registrations

### Example 3: Manual Query (Advanced)

For advanced use cases, query search history:

```typescript
import { getSearchHistory } from "@/lib/search-history";

// Fetch current user's search history
const history = await getSearchHistory();
history.forEach(record => {
  console.log(`Searched: ${record.searched_reg_no} (${record.searched_name})`);
});
```

## Auto-Cleanup Details

**When:** Triggered every time a user fetches their search history  
**What:** Deletes all records created more than 3 days ago  
**Example:**
- Search on Day 1 at 10:00 AM → Kept until Day 4 at 10:00 AM
- After Day 4 at 10:00 AM → Automatically deleted on next fetch

## Database Migration Files

The search history feature uses multiple migration files for:
1. **06_create_search_history_table.sql** - Initial schema with indexes
2. **search_history_rls** - Row-Level Security policies
3. **search_history_deduplication** - Duplicate prevention logic
4. **search_history_unique_constraint** - UNIQUE constraint for data integrity

Table is managed through InsForge admin console or SQL schema creation.

---

## Security Considerations

- **Row Level Security (RLS)** enabled on search_history table
- Users can only view their own search history
- Email is used as user identifier (from localStorage)
- All queries require valid user email header
- InsForge automatic encryption for sensitive data

## Performance Notes

- Indexes optimized for common queries
- Cleanup happens automatically during nightly jobs
- Minimal database growth (auto-cleanup prevents overflow)
- Search queries are cached in component state
- Leverages InsForge's optimized PostgREST API

## Troubleshooting

### Searches not being logged?
1. Verify user is authenticated (session exists)
2. Check `/api/v2/student/profile` is called when viewing profiles
3. Confirm user email is extracted correctly from session
4. Verify InsForge database connection is active
4. Check database migration 09 was applied (for UNIQUE constraint)
5. Review server logs for errors in `logSearchHistoryServer()`

### Duplicate searches appearing in database?
1. Run migration 08 to deduplicate existing records
2. Ensure migration 09 (UNIQUE constraint) is applied
3. Verify upsert pattern in search-history-server.ts

### Admin dashboard not showing search logs?
1. Confirm you're logged in as owner/admin
2. Verify `/api/admin/search-history-by-user` endpoint works (test in browser)
3. Check user has 'owner' or 'admin' role in users table
4. Use refresh button to reload latest data

### Export to CSV not working?
1. Check browser console for JavaScript errors
2. Verify data exists in admin panel before exporting
3. Check file download location (usually Downloads folder)

### History not showing for specific user?
1. Confirm records are less than 3 days old
2. Verify user email is stored correctly in session and search_history table
3. Check database for records: `SELECT * FROM search_history WHERE user_email = 'user@example.com'`

### Old records not deleting?
1. Auto-cleanup happens during data access
2. Manually trigger by refreshing admin panel
3. Check database logs for errors
4. Verify current server time is correct

## Future Enhancements

- Search frequency analytics
- Most searched students leaderboard
- Search export functionality
- Advanced search filters
- Search result caching
- Real-time search suggestions

## File Structure

```
src/
├── app/
│   ├── api/
│   │   ├── v2/
│   │   │   └── student/
│   │   │       └── profile/
│   │   │           └── route.ts              # Auto-logging happens here
│   │   ├── admin/
│   │   │   └── search-history-by-user/
│   │   │       └── route.ts                  # Admin API for grouped logs
│   │   └── student/
│   │       └── search-history/
│   │           └── route.ts                  # Legacy manual logging API
│   └── admin/
│       └── search-logs-by-user/
│           └── page.tsx                      # Admin dashboard for search logs
├── components/
│   └── dashboard/
│       ├── search-history-panel.tsx          # History display component
│       └── student-profile-search.tsx        # Search interface
├── hooks/
│   └── use-search-history.ts                 # React hook
├── lib/
│   ├── search-history.ts                     # Client-side utilities
│   └── search-history-server.ts              # Server-side logging with upsert
└── types/
    └── search-history.ts                     # TypeScript types

supabase/
└── migrations/
    ├── 06_create_search_history_table.sql
    ├── 07_fix_search_history_rls.sql
    ├── 08_deduplicate_search_history.sql
    └── 09_add_unique_constraint_search_history.sql
```

**Key Files:**
- **search-history-server.ts**: Server-side upsert logging (PRIMARY)
- **route.ts in /api/v2/student/profile**: Where auto-logging is triggered
- **search-logs-by-user/page.tsx**: Admin dashboard to view all logs
- **search-history-by-user/route.ts**: Admin API returning grouped data

## Support

For issues or questions about the search history feature:
1. Check the troubleshooting section
2. Review the integration examples
3. Check browser console for error messages
4. Verify database migration was successful
