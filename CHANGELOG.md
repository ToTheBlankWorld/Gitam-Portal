# Changelog

All notable changes to Gitam-Repo are documented in this file.

## [1.5.0] - 2026-03-06

### Added
- 🛡️ **Protection List System**: New feature to protect specific student registrations from view
  - Admin can add registrations to a protection list from new admin panel
  - Non-owner users see custom protection message instead of student data
  - Owners can always view protected registrations without restriction
  - New `/admin/protection-list` page for management
  - New database table `protection_list` with registration protection records
  - API endpoints: `GET/POST /api/admin/protection-list`, `DELETE /api/admin/protection-list/{id}`
  - Integration with student profile search - checks protection before returning data
  - Search component handles 403 Protection error and displays custom message
  - New Shield icon in admin sidebar navigation

### Fixed
- 🐛 **Protection List API**: Enhanced error handling with detailed logging for session/authentication issues
- 🐛 **Protection List Frontend**: Improved error messages showing specific status codes and error reasons

### Removed
- 🗑️ **Hardcoded Protection Check**: Removed hardcoded registration number block from login-form.tsx
  - Previously blocked `2023001127` with message "U CAN'T SEE THE LEGENDS INFO"
  - Replaced with dynamic database-driven Protection List system

### Changed
- 📝 **Student Profile API**: Now checks `protection_list` table before returning profile data
- 🔐 **Access Control**: Protection now checked on all registration searches, not just login

---

## [1.4.0] - 2026-03-05

### Added
- 🎓 **Results Page**: Fully working academic results page with real SGPA/CGPA from GITAM APIs
- 📊 **Sessional Marks**: Displays S1/S2 sessional marks, internal grades, and credits for Sem 5+ subjects
- 📈 **SGPA Progression**: Overview tab with SGPA history chart across all semesters
- 🔢 **SGPA Calculator**: Manual SGPA calculator with customizable subjects, credits and grades
- 🏆 **Supply Results**: Supplementary/re-examination results tab (shown only when data exists)
- 🔄 **Batch Year Routing**: Automatically routes semesters based on batch year (2023→Sem5+, 2024→Sem3+, 2025→Sem1+)

### Fixed
- 🐛 **Real SGPA from API**: Dashboard and Results page now show official SGPA (e.g. 8.38) from GITAM system instead of 0.00
- 🐛 **Real CGPA from API**: Dashboard CGPA now reflects latest value from Sem5+ performance data
- 🐛 **Edge function SGPA source**: `Student_assessement` returns `sgpa: null`; fixed by fetching SGPA from `getsemmarksdata` endpoint in parallel
- 🐛 **Dashboard SGPA**: Was reading from old `semesters` array (Sem 1–4); now reads from `sem5Plus` (latest sessional semester) first

### Changed
- ⚡ **Edge Function `swift-handler`**: Rewritten from Supabase to InsForge format with 4 parallel API calls
- 🧹 **Removed calculated SGPA logic**: Dropped `calculateExpectedSGPA()` — only official API values shown
- 🗑️ **Removed temp files**: Deleted `swift-handler.js`, `swift-handler-clean.js`, `swift-handler-rewrite.js`, `Gitam Repo Website.rar`

---

## [1.3.0] - 2026-03-02

### Added

#### Login Page Alert System
- 🔔 **Dynamic Alert Banner**: Admin-controlled alert banner displayed above the sign-in card on the login page
- 🎨 **3 Alert Types**:
  - ✅ **Good** (Green) — "All Systems Operational" for announcements & good news
  - 🟡 **Update** (Yellow) — "Update / Announcement" for general notices
  - 🔴 **Issue** (Red) — "Connection Issues" for outages or problems
- 💬 **Custom Message**: Admin sets any message text that is reflected live on the login page
- 🛠️ **Admin Control**: New "Connection Issues Alert" section in Server Settings admin panel
  - Toggle switch to enable/disable instantly
  - Alert type selector (3 buttons: Good / Update / Issue)
  - Custom message textarea
  - Saves to `server_settings` table (`alert_enabled`, `alert_message`, `alert_type`)
- 🗄️ **Database**: Three new rows in `server_settings` table for alert state

#### Search Logs
- 🗑️ **Clear All Logs Button**: New "Clear All Logs" button in `/admin/search-logs-by-user` that deletes all search logs across all users with a confirmation dialog

### Fixed
- 🐛 **Search Logs "Unauthorized" Error**: API was trying to read InsForge server-side session (which is client-only). Fixed by passing `x-user-email` header from `localStorage` same as all other admin APIs.
- 🧹 **Removed dead code**: Removed unused `getSession`/`createInsForgeServerClient` imports from search-history-by-user route

### Cleaned
- 🗑️ Deleted obsolete migration scripts: `insforge-auto-import.js`, all `insforge-*.sql` files
- 🗑️ Deleted backup `.rar` file from repo root
- 🗑️ Removed redundant/duplicate `.md` files: `INSFORGE_DATA_IMPORT.md`, `INSFORGE_FIX_TABLES.md`, `INSFORGE_MIGRATION_CHECKLIST.md`, `INSFORGE_QUICK_IMPORT.md`, `RATE_LIMIT_DOCUMENTATION.md`, `EDGE_FUNCTION_SETUP.md`

---

## [1.2.0] - 2026-02-25

### Added
- ✅ Full backend migration from Supabase to InsForge
- ✅ Google OAuth account picker (`prompt=select_account`)
- ✅ Removed all Supabase dependencies and folders

---

## [1.1.0] - 2026-02-21

### Added

#### Rate Limiting System
- 🔒 **Daily Search Quota**: Regular users limited to 5 searches per day
- ⏰ **Automatic Reset**: Quotas reset at midnight IST (Indian Standard Time, UTC+5:30)
- 👑 **Admin/Owner Exemption**: Admins and owners have unlimited searches
- 📊 **Real-time Counter**: Shows remaining searches and reset time
- ⚠️ **Smart Blocking**: Blocks searches when limit reached with clear warning message
- 🗑️ **Auto-Cleanup**: Old quota records automatically deleted at daily reset
- 📈 **Performance**: Indexed database queries for instant lookups

#### Database
- 📋 **daily_search_quotas Table**: Tracks daily search usage per user
  - User email and search count
  - Automatic reset time (next midnight IST)
  - Last search timestamp for audit trails
  - RLS policies for security

#### API Endpoints
- ✅ `/api/student/rate-limit` (GET) - Check remaining searches
- ✅ `/api/student/rate-limit` (POST) - Get detailed statistics

#### Documentation
- 📚 **RATE_LIMIT_DOCUMENTATION.md**: Comprehensive guide on rate limiting system
- 🔧 **Migration File**: `13_fresh_daily_quotas_table.sql` with schema and cleanup functions

### Changed
- 🔄 **Rate Limit Logic**: Migrated to clean, production-ready implementation
- 🌍 **Timezone Support**: All calculations now use Indian Standard Time (IST)
- 📱 **User UI**: Added quota display on search results

### Fixed
- 🐛 **Search Count Deduplication**: Prevents double-counting searches from duplicate requests
- 🔐 **RLS Policies**: Proper service role permissions on quotas table

## [1.0.0] - 2024-02-02

### Added

#### Owner Authentication & Management
- 👑 **Owner Detection System**: Automatic detection of owner role after Google OAuth sign-in
- 🎛️ **Owner Choice Page**: Interface allowing owners to select between Admin Panel and Student Portal
- 🔒 **localStorage Flag** (`ownerChosenGRepo`): Prevents redirect loops when owner accesses student portal

#### Server Management Features
- 🖥️ **Server Status Toggle**: Global on/off switch for entire platform in admin panel
- 📝 **Custom Offline Messages**: Configure custom maintenance messages displayed when server is offline
- 🔄 **Auto-Refresh Detection**: Client-side health check every 5 seconds to detect server restoration
- 🛠️ **Maintenance Page**: Dedicated page shown to users when server is offline with custom messages

#### Database
- 📊 **server_settings Table**: New key-value storage for global platform settings
  - `server_enabled`: Boolean toggle stored as text ('true'/'false')
  - `server_offline_message`: Custom maintenance message
  - Audit tracking with `updated_by` and `updated_at`

#### API Endpoints
- ✅ `/api/health` - Server status check (returns `server_enabled` and offline message)
- ✅ `/api/admin/server-settings` - Manage server settings (GET/POST)
- ✅ `/api/auth/callback` - Enhanced with role-based session creation

#### Documentation
- 📖 **OWNER_AUTHENTICATION.md**: Comprehensive guide for owner authentication system
  - Detailed flow diagrams (text-based)
  - API endpoint documentation
  - Database schema explanation
  - Troubleshooting guide
- 📖 **SUPABASE_SETUP.md**: Enhanced with server_settings table setup
  - New migration for server_settings
  - RLS policies for server management
  - Configuration instructions

### Fixed

- ❌ **Empty Error Object Serialization**: Fixed API responses returning `{}` instead of error messages
  - Implemented proper Error object conversion to strings
  - Added error.message extraction for Supabase errors
- ❌ **Owner Redirect Loop**: Fixed infinite redirects when owners tried to access student portal
  - Added localStorage flag to track owner's choice
  - Updated login form to check flag first
- ❌ **RLS Policy Violations**: Fixed client-side database errors
  - Created server-side API using admin client (service role)
  - All user input now goes through secure API endpoints
- ❌ **Server Status Timing**: Fixed users submitting registration numbers on offline server
  - Moved server status check to immediately after OAuth sign-in
  - Server status verified before showing registration form
- ❌ **Duplicate Migration Files**: Cleaned up redundant migration #03
- ❌ **Incomplete server_settings Table Definition**: Consolidated missing column into migration 05

### Changed

- 💾 **Migration 05**: Now includes complete server_settings table with both settings initialized
- 🔄 **LoginForm Component**: Enhanced with server status checking and owner detection flow
- 🔄 **Admin Dashboard**: New `/admin/server-settings` page with server toggle and message editor
- 📋 **README.md**: Updated with owner features, server management, and new troubleshooting section

### Removed

- 🗑️ **Temporary Files**:
  - `cookies.txt` - Temporary file
  - `run-migration.sh` - Superseded by Supabase CLI
  - `COMPLETION_BANNER.txt` - Build artifact
  - `fetch-ajax-data.ts` - Unused endpoint discovery
  - `discover-endpoints.ts` - Unused endpoint discovery
  - `detailed-endpoints.ts` - Unused endpoint documentation
  - `llm.txt/` folder - Temporary LLM context files
  - `scripts/` directory - All temporary test scripts
  - `AttendanceSample.csv` - Unused sample data
  - `calender.json` - Unused calendar data
  - `components.json` - Unused config file
  - "vercel env" - Obsolete environment file
  - `supabase/migrations/07_add_server_offline_message.sql` - Consolidated into migration 05

### Database Changes

#### New Table: server_settings
```sql
CREATE TABLE server_settings (
  id UUID PRIMARY KEY,
  key VARCHAR(255) UNIQUE,        -- 'server_enabled' or 'server_offline_message'
  value TEXT,                     -- 'true'/'false' or custom message
  description TEXT,
  updated_by VARCHAR(255),
  updated_at TIMESTAMP,
  created_at TIMESTAMP
);
```

#### RLS Policies Added
- Public read access to `server_settings` (required for `/api/health`)
- Admin/owner write access to `server_settings` (enforced via API)

#### Migrations Updated
- Migration 01: Create user_logins table with authentication fields
- Migration 02: Enable RLS and basic security policies
- Migration 03: Add role column for RBAC (user/admin/owner)
- Migration 04: Add is_banned column for user banning
- Migration 05: Create server_settings table with initialization (NEW - Enhanced)

### Architecture

#### New Components
- **OwnerChoice Page** (`src/app/owner-choice/page.tsx`): Choice interface for owner actions
- **AdminServerSettings Page** (`src/app/admin/server-settings/page.tsx`): Server management UI
- **MaintenancePage** (`src/app/server-off/page.tsx`): Offline message display page

#### Enhanced Components
- **LoginForm** (`src/components/auth/login-form.tsx`): 
  - Owner detection logic
  - Server status checking
  - Conditional routing based on role and server status

#### New API Endpoints
- **GET /api/health**: Check server status
- **GET /api/admin/server-settings**: Fetch current settings
- **POST /api/admin/server-settings**: Update settings (toggle or message)

### Security

- ✅ Server settings protected by RLS policies requiring admin/owner role
- ✅ Admin client (service role key) used for configuration changes
- ✅ All owner-related operations require verified session
- ✅ localStorage flags used carefully with session validation

### Performance

- ✅ Server status cached in frontend (5-second auto-refresh)
- ✅ Reduced database queries with dedicated health endpoint
- ✅ Optimized owner detection during login flow

### Breaking Changes

⚠️ **None** - This version is fully backward compatible.

### Migration Path

To upgrade to v1.0.0:

1. Run all 5 migrations in order (auto-applied by Supabase on deployment)
2. Update your deployed code to v1.0.0
3. Set your email as owner in users table:
   ```sql
   UPDATE users SET role = 'owner' WHERE email = 'your@email.com';
   ```
4. Server features are immediately available in admin panel

### Author

Gitam-Repo Development Team

### Version History

- **v1.0.0** (2024-02-02): Initial release with owner authentication and server management
