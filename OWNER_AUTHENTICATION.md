# 👑 Owner Authentication & Server Management

This document explains the owner authentication flow and server management features in Gitam-Repo.

## Table of Contents

- [Overview](#overview)
- [Authentication Flow](#authentication-flow)
- [Owner Choice Page](#owner-choice-page)
- [Server Management](#server-management)
- [Architecture](#architecture)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [Troubleshooting](#troubleshooting)

---

## Overview

The platform supports three user roles with distinct experiences:

| Role | Experience | Features |
|------|-----------|----------|
| **Owner** | Choice Page + Either Admin or Student | Full platform control, admin panel |
| **Admin** | Admin Dashboard only | Server management, user settings |
| **User** | Student Portal | Access own academic data |

### Key Features

- **Automatic Owner Detection**: Owners are identified immediately after Google sign-in
- **Choice Interface**: Owners select whether to access Admin Panel or Student Portal
- **Server Status Gating**: Entire platform checks server status before allowing access
- **Maintenance Mode**: Custom offline messages displayed when server is disabled
- **Real-time Health Checks**: Client-side auto-refresh to detect server restoration

---

## Authentication Flow

### Step-by-Step User Journey

```
┌─────────────────────────────────────────────────────────┐
│ 1. User Visits Homepage                                  │
│    → Sees "Sign in with Google" button                   │
└──────────────────────────┬──────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────┐
│ 2. Google OAuth Redirect                                 │
│    → User authenticates with Google                      │
│    → Redirected to /auth/callback with code             │
└──────────────────────────┬──────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────┐
│ 3. Backend Callback Processing                           │
│    → API route /auth/callback receives code             │
│    → Gets user info from Google                          │
│    → Looks up user in 'users' table by email            │
│    → Retrieves role (owner/admin/user)                  │
│    → Creates session with role included                 │
└──────────────────────────┬──────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────┐
│ 4. Server Status Check                                   │
│    → Client fetches /api/health                         │
│    → Checks if server_enabled = 'true'                  │
│    → Verifies platform is online                        │
└──────────────────────────┬──────────────────────────────┘
                           ↓
                    ┌──────────────┐
                    │  Is Server   │
                    │    Online?   │
                    └──────┬───────┘
                    ┌──────┴──────┐
                    ↓             ↓
            YES            NO
            │              │
            ↓              ↓
    ┌──────────────┐   ┌──────────────┐
    │   Continue   │   │ Redirect to  │
    │   Auth Flow  │   │ Maintenance  │
    └──────┬───────┘   │   Page       │
           ↓            └──────────────┘
    ┌──────────────────────────┐
    │   Check User Role        │
    │   from Session           │
    └──────┬────────┬──────────┘
           │        │
      ┌────┘        └──────┐
      ↓                     ↓
  ┌─────────┐          ┌─────────┐
  │ Owner   │          │ Regular │
  │  Role?  │          │  User   │
  └────┬────┘          └────┬────┘
       ↓                    ↓
  ┌─────────────────┐  ┌───────────────┐
  │ Owner Choice    │  │ Registration  │
  │ Page            │  │ Number Form   │
  │ - Admin Panel   │  │ (if student)  │
  │ - G-Repo        │  └─────┬─────────┘
  └────┬────────────┘        ↓
       ↓                 ┌──────────────┐
       │                 │ Process Reg  │
       │                 │ Number       │
       │                 │ → Dashboard  │
       │                 └──────────────┘
       │
       ├─→ Admin Choice:
       │   Redirect to /admin
       │   → Admin Dashboard
       │   → Server Settings
       │   → User Management
       │
       └─→ G-Repo Choice:
           Set localStorage flag
           Show regdno form
           → Same flow as regular user
```

### Detailed Flow for Owners

**When Owner Signs In:**

1. **Google OAuth** → User authenticates and returns to callback
2. **Session Creation** → Backend creates session with role = 'owner'
3. **Server Check** → Frontend verifies server is online
4. **Owner Detection** → Role check identifies user as owner
5. **Choice Page Display** → Two options:
   - **Admin Panel** → Full admin dashboard with server controls
   - **G-Repo** → Student portal experience (with localStorage flag)

**Key Mechanism: localStorage Flag**

The `ownerChosenGRepo` flag prevents infinite redirects:

```javascript
// When owner selects G-Repo:
localStorage.setItem('ownerChosenGRepo', 'true');

// Login form checks this FIRST:
if (ownerChosenGRepo === 'true') {
  // skip owner detection, show regdno form
  return <RegistrationNumberForm />;
}
```

---

## Owner Choice Page

### Location
`src/app/owner-choice/page.tsx`

### Purpose
Allows owner to select between Admin Panel and Student Portal access

### Visual Options

```
┌────────────────────────────────────────────┐
│         Welcome, Owner                     │
│                                            │
│   Choose your next action:                 │
│                                            │
│   ┌──────────────────┐  ┌──────────────┐ │
│   │  Admin Panel     │  │   G-Repo     │ │
│   │  (Purple)        │  │   (Blue)     │ │
│   │                  │  │              │ │
│   │ Manage server,   │  │ Access as a  │ │
│   │ settings, users  │  │ regular      │ │
│   │                  │  │ student      │ │
│   └──────────────────┘  └──────────────┘ │
│                                            │
└────────────────────────────────────────────┘
```

### Button Actions

**Admin Panel Button (Purple)**
- Redirect: → `/admin/server-settings`
- Experience: Full admin dashboard
- Permissions: All admin features including server toggle

**G-Repo Button (Blue)**
- Action: Set `localStorage.setItem('ownerChosenGRepo', 'true')`
- Redirect: → `/` (homepage with flag set)
- Experience: Student portal (same as regular user)

---

## Server Management

### Admin Dashboard
`src/app/admin/server-settings/page.tsx`

### Server Status Toggle

**What It Controls**
- Global on/off switch for entire platform
- When OFF: Users redirected to maintenance page
- When ON: Users can access their normal interface

**How to Toggle**
1. Navigate to Admin Dashboard: `/admin/server-settings`
2. Find **"Server Status"** card
3. Toggle: **ON** ⟷ **OFFLINE**
4. Change takes effect immediately

**Behind the Scenes**
- Updates `server_settings` table: `server_enabled` → 'true'/'false'
- All clients check `/api/health` every 5 seconds
- Maintenance page auto-refreshes when server comes back online

### Offline Message Configuration

**What It Does**
- Displays custom message on maintenance page when server is offline
- Useful for communicating reasons for downtime
- Default message: *"We're conducting scheduled maintenance. Please check back shortly."*

**How to Set Custom Message**
1. In Admin Dashboard, scroll to **"Offline Message"** card
2. Enter custom text in textarea
3. Click **"Save Message"**
4. Message saves independently (doesn't affect server toggle)

**Example Messages**
```
"Database upgrade in progress. Back online in 2 hours."
"Emergency maintenance. Estimated completion: 3:00 PM IST"
"Server migration in progress. Thank you for your patience."
```

**Default Fallback**
If no custom message set, displays:
```
We're conducting scheduled maintenance.
Please check back shortly.
```

---

## Architecture

### Component Hierarchy

```
LoginForm (src/components/auth/login-form.tsx)
├─ Detects Google OAuth callback
├─ Checks server status via /api/health
├─ If server offline → Redirect to /server-off
├─ If user is owner → Redirect to /owner-choice
├─ If regular user → Show registration form
└─ Handles registration number submission

OwnerChoice (src/app/owner-choice/page.tsx)
├─ Displays two buttons: Admin Panel / G-Repo
├─ Admin → Redirect to /admin/server-settings
└─ G-Repo → Set flag + Show regdno form

AdminDashboard (src/app/admin/server-settings/page.tsx)
├─ Server Status Card → Toggle server on/off
├─ Offline Message Card → Edit custom message
├─ Fetches current settings on load
└─ Real-time feedback on changes

MaintenancePage (src/app/server-off/page.tsx)
├─ Displays offline message from database
├─ Auto-refresh: Check /api/health every 5 seconds
├─ "Refresh" button for manual check
└─ "Sign Out" button for logout
```

### Data Flow

```
Frontend                Backend              Database
─────────────────────────────────────────────────────

User Signup
├─ Google OAuth
└─→ /auth/callback
    └─→ users table
        └─ Create session

Server Status Check
└─→ /api/health
    └─→ server_settings table
        └─ Check: server_enabled

Admin Toggle Server
├─ Click toggle button
└─→ /api/admin/server-settings (POST)
    └─→ server_settings table
        └─ Update: server_enabled

Admin Update Message
├─ Enter message + Click Save
└─→ /api/admin/server-settings (POST)
    └─→ server_settings table
        └─ Update: server_offline_message

Get Offline Message
└─→ /api/admin/server-settings (GET)
    └─→ server_settings table
        └─ Return current message
```

---

## API Endpoints

### 1. `/api/auth/callback` (POST)

**Purpose**: Handles Google OAuth callback and user registration

**Request Body**
```json
{
  "code": "auth_code_from_google",
  "email": "user@gmail.com",
  "fullName": "User Name",
  "regdno": "21072A0X01" // Optional, for initial sign-up
}
```

**Response**
```json
{
  "success": true,
  "role": "owner" | "admin" | "user",
  "is_banned": false,
  "student": { /* student data */ }
}
```

**Key Features**
- Looks up user in `users` table by email
- Returns role for conditional frontend routing
- Creates session with role included
- Validates registration number format

---

### 2. `/api/health` (GET)

**Purpose**: Check if server is online

**Query Parameters**: None

**Response** (Success - Server Online)
```json
{
  "status": "ok",
  "server_enabled": true,
  "timestamp": "2024-02-02T10:30:00Z"
}
```

**Response** (Server Offline)
```json
{
  "status": "maintenance",
  "server_enabled": false,
  "message": "We're conducting scheduled maintenance...",
  "timestamp": "2024-02-02T10:30:00Z"
}
```

**Used By**
- Frontend: After Google sign-in to check if platform is online
- Maintenance page: Auto-refresh every 5 seconds
- Users: Manual check via refresh button

---

### 3. `/api/admin/server-settings` (GET)

**Purpose**: Fetch current server settings

**Authentication**: Requires admin/owner role

**Response**
```json
{
  "server_enabled": "true",
  "server_offline_message": "Custom message here"
}
```

**Default Behavior**
- If server_settings table is empty, auto-inserts defaults
- Returns current values or creates them on first call

---

### 4. `/api/admin/server-settings` (POST)

**Purpose**: Update server settings (toggle or message)

**Authentication**: Requires admin/owner role

**Request Body** (Toggle Server)
```json
{
  "server_enabled": "true" | "false"
}
```

**Request Body** (Update Message)
```json
{
  "server_offline_message": "Custom maintenance message"
}
```

**Request Body** (Both)
```json
{
  "server_enabled": "true",
  "server_offline_message": "Custom message"
}
```

**Response**
```json
{
  "success": true,
  "message": "Settings updated",
  "updated_values": {
    "server_enabled": "true",
    "server_offline_message": "..."
  }
}
```

**Key Features**
- Uses admin client (bypasses RLS policies)
- Empty message → Uses DEFAULT_MESSAGE
- Non-empty message → Uses custom message
- Updates take effect immediately

---

## Database Schema

### users Table

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  fullname VARCHAR(255),
  role VARCHAR(20) NOT NULL
    CHECK (role IN ('user', 'admin', 'owner')),
  is_banned BOOLEAN DEFAULT FALSE,
  phone VARCHAR(20),
  registrationNumber VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Example data:
-- email: "owner@gmail.com", role: "owner", is_banned: false
-- email: "admin@gmail.com", role: "admin", is_banned: false
-- email: "student@gmail.com", role: "user", is_banned: false
```

### server_settings Table

```sql
CREATE TABLE server_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key VARCHAR(255) UNIQUE NOT NULL,
  value TEXT,
  description TEXT,
  updated_by VARCHAR(255),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Example data:
-- key: "server_enabled"
-- value: "true" (string, not boolean)
-- updated_by: "owner@gmail.com"
--
-- key: "server_offline_message"
-- value: "We're conducting scheduled maintenance..."
-- updated_by: "owner@gmail.com"
```

### Key Design Decisions

1. **value column is TEXT not BOOLEAN**
   - Stores both boolean toggles and text messages
   - Flexible key-value structure for future settings
   - String values ensure consistent type handling

2. **users table is source of truth for roles**
   - Not stored in session or JWT
   - Always fetches from database on login
   - Prevents stale role data

3. **Admin client bypasses RLS**
   - Service role key has full database access
   - Client never directly writes to server_settings
   - All writes go through `/api/admin/server-settings`

---

## Troubleshooting

### Issue: Owner Redirects to Regdno Form

**Problem**: Owner sees registration number form instead of choice page

**Solutions**:
1. Verify `role = 'owner'` in users table
   ```sql
   SELECT email, role FROM users WHERE email = 'your@email.com';
   ```

2. Check server status
   ```sql
   SELECT * FROM server_settings WHERE key = 'server_enabled';
   ```

3. Clear browser cache and cookies

4. Check browser console for errors in `/api/health` call

### Issue: Admin Panel Not Loading

**Problem**: Blank page or redirect loop on `/admin/server-settings`

**Solutions**:
1. Verify role is 'owner' or 'admin'
   ```sql
   SELECT role FROM users WHERE email = 'your@email.com';
   ```

2. Check service role key in `.env.local`
   - Must be set for admin client
   - Don't confuse with anon key

3. Verify RLS policies are enabled on server_settings table

4. Check network tab for API call failures

### Issue: Server Toggle Not Working

**Problem**: Clicking toggle doesn't change server status

**Solutions**:
1. Verify `/api/admin/server-settings` endpoint exists
2. Check POST request in browser Network tab
3. Ensure SUPABASE_SERVICE_ROLE_KEY is in .env.local
4. Check server_settings table for corrupted data:
   ```sql
   DELETE FROM server_settings;
   ```
   Then refresh admin panel to auto-create defaults

### Issue: Maintenance Page Won't Update

**Problem**: Server toggled on but maintenance page still showing

**Solutions**:
1. Click "Refresh" button on maintenance page
2. Check `/api/health` returns correct status
3. Clear browser localStorage:
   ```javascript
   // In console
   localStorage.clear();
   ```
4. Hard refresh: Ctrl+Shift+R (or Cmd+Shift+R on Mac)

### Issue: Custom Offline Message Not Showing

**Problem**: Default message displays instead of custom message

**Solutions**:
1. Verify message was saved in admin panel
2. Check server_settings table:
   ```sql
   SELECT * FROM server_settings WHERE key = 'server_offline_message';
   ```
3. Ensure message value is not empty
4. Check `/api/admin/server-settings` GET response

---

## Testing the Complete Flow

### Manual Test Checklist

- [ ] **Test 1**: Sign in as owner → See choice page
- [ ] **Test 2**: Choose Admin Panel → See admin dashboard
- [ ] **Test 3**: Choose G-Repo → See regdno form
- [ ] **Test 4**: Toggle server off → See maintenance page
- [ ] **Test 5**: Update offline message → Verify on maintenance page
- [ ] **Test 6**: Toggle server on → Maintenance page auto-refreshes
- [ ] **Test 7**: Sign in as regular user → Skip choice page
- [ ] **Test 8**: Try to access `/admin` as regular user → Should redirect or error

---

## Summary

The owner authentication system provides:

✅ **Automatic Role Detection** - Owners identified immediately after sign-in
✅ **Choice Interface** - Select between admin and student experiences
✅ **Server Status Gating** - Platform checks server before allowing access
✅ **Customizable Maintenance** - Own offline messages and status
✅ **Real-time Updates** - Immediate effect when toggling server status
✅ **Graceful Fallbacks** - Default messages and error handling

This architecture ensures owners can manage the platform without disrupting the student experience, while maintaining clear separation of roles and permissions.
