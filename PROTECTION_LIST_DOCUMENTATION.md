# 🛡️ Protection List Documentation

## Overview

The Protection List system allows **owners only** to protect specific student registrations from being viewed or accessed by non-owner users.

**Key behaviors:**
- Non-owner users trying to login with a protected registration are blocked at the login page
- They see a dedicated warning page with the custom protection message
- **Owners can bypass protection entirely** - they can login and access any registration without restrictions
- Protection is enforced across all student profile search endpoints

This is useful for protecting specific students whose data should be kept private (e.g., special cases, VIPs, sensitive instances, or legend accounts).

---

## 🎯 Key Features

### ✅ Owner-Only Management
- Only account owners can manage the protection list
- Owners can view AND login with protected registrations without any restrictions
- All other roles get blocked with a custom message at login

### ✅ Custom Protection Messages
- Set a custom message displayed when non-owners try to login with a protected registration
- Message appears in a prominent warning popup
- Example messages:
  - "This account is restricted"
  - "Nice Try bro"
  - "U CAN'T SEE THE LEGENDS INFO"
  - "This student's profile is protected"

### ✅ Multi-Level Protection
- **Login-level**: Blocks at login form before accessing dashboard
- **Search-level**: Blocks when searching protected registrations via API
- **Consistent messaging**: Same custom message shown everywhere

### ✅ Easy Management
- Add/edit/remove registrations from admin panel
- Search and filter protected registrations instantly
- View protection creation dates and details
- Edit protection messages without changing registration number

### ✅ Automatic Enforcement
- Checks happen automatically on login
- Checks happen on all student profile searches
- Works across all API endpoints (v1, v2, etc.)

---

## 🔄 Login Flow with Protection

### **Non-Owner User Flow (Protected Registration)**
```
1. User signs in with Google
2. User enters protected registration number (e.g., 2023001427)
3. System checks protection_list table
4. Protection found! ⚠️
5. Login blocked → Redirect to Warning Page
6. Warning Page displays:
   - Custom protection message: "Nice Try bro"
   - Sign Out button
   - Home button
```

### **Owner User Flow (Protected Registration)**
```
1. Owner signs in with Google
2. Owner enters protected registration number (e.g., 2023001427)
3. System checks if user is owner → YES ✅
4. Protection check bypassed (no blocking)
5. Login succeeds → Redirect to dashboard
6. Full access to all data (no restrictions)
```

### **Non-Owner User Flow (Unprotected Registration)**
```
1. User signs in with Google
2. User enters regular registration number (e.g., 2023001500)
3. System checks protection_list → Not found
4. Login succeeds → Redirect to dashboard
5. Normal access (subject to rate limits)
```

---

## 📱 Admin Panel Interface

### Access Protection List

1. **Location**: Admin Dashboard → Sidebar → "Protection List"
2. **URL**: `https://your-app.com/admin/protection-list`
3. **Requirement**: Owner role only
4. **Icon**: Shield icon in admin navigation

### Add Protection

1. Click **"Add Protection"** button (top right)
2. Fill `Registration Number` (e.g., `2023001127`)
3. Enter **Protection Message** (displayed to blocked users)
4. Click **"Add Protection"**
5. Form clears, protection appears in list instantly

### Edit Protection

1. Click **blue pencil icon** next to registration
2. Edit **both** registration number AND message
3. Click **"Update Protection"**
4. Changes saved instantly

### Remove Protection

1. Click **red trash icon** on the right
2. Confirm removal - registration is unprotected immediately
3. Users can now login/search normally

### Search Protected Registrations

1. Use **Search box** at the top
2. Type registration number to filter
3. Results update in real-time
4. Shows total count: "X registration(s) protected"

---

## 🔌 API Endpoints

### GET /api/admin/protection-list
**Fetch all protected registrations**

```bash
curl -X GET "https://api.your-app.com/api/admin/protection-list"
```

**Requirements:**
- Owner role
- Valid session

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "registration_number": "2023001127",
      "protection_message": "This student's profile is protected",
      "created_at": "2026-03-06T10:00:00Z"
    }
  ]
}
```

**Status Codes:**
- `200` - Success
- `401` - Not authenticated
- `403` - Only owners can access
- `500` - Server error

---

### POST /api/admin/protection-list
**Add a registration to protection list**

```bash
curl -X POST "https://api.your-app.com/api/admin/protection-list" \
  -H "Content-Type: application/json" \
  -d '{
    "registration_number": "2023001127",
    "protection_message": "Access restricted"
  }'
```

**Requirements:**
- Owner role
- Valid session
- Unique registration number (can't protect same reg twice)

**Request Body:**
```json
{
  "registration_number": "string (required)",
  "protection_message": "string (required)"
}
```

**Response:**
```json
{
  "data": {
    "id": "uuid",
    "registration_number": "2023001127",
    "protection_message": "Access restricted",
    "created_at": "2026-03-06T10:00:00Z"
  }
}
```

**Status Codes:**
- `201` - Created successfully
- `400` - Missing required fields
- `401` - Not authenticated
- `403` - Only owners can manage
- `500` - Server error (may include duplicate key error)

---

### DELETE /api/admin/protection-list/{id}
**Remove a registration from protection list**

```bash
curl -X DELETE "https://api.your-app.com/api/admin/protection-list/{protection-id}"
```

**Requirements:**
- Owner role
- Valid session
- Valid protection ID

**Response:**
```json
{
  "message": "Protection removed successfully"
}
```

**Status Codes:**
- `200` - Removed successfully
- `401` - Not authenticated
- `403` - Only owners can manage
- `400` - Missing protection ID
- `500` - Server error

---

## � Login Page Protection

### Overview
The protection system now blocks non-owner users **at the login stage** before they access the dashboard. This is the first line of defense for protecting sensitive student accounts.

### How Login Protection Works

**Step 1: User Logs In with Google**
- User authenticates with their email
- Redirected to login form
- Must enter their registration number

**Step 2: System Checks Protection**
- After user enters registration number
- Server checks `protection_list` table
- If registration is protected AND user is not owner → login blocked

**Step 3: Decision Point**

| Scenario | Action | Result |
|----------|--------|--------|
| **Protected + Normal User** | Block login | Redirect to warning page |
| **Protected + Owner** | Allow login | Full access to dashboard |
| **Unprotected + Any User** | Allow login | Normal dashboard access |

**Step 4: Warning Page (if Blocked)**
- User sees `protected-registration` page
- Displays custom protection message
- Shows "Sign Out" and "Home" buttons
- No way to bypass protection from UI

### Warning Page Features

**Location**: `/protected-registration`

**Displayed When**: Non-owner tries to login with protected registration

**Shows:**
- ⚠️ Large warning icon
- Custom protection message (e.g., "U CAN'T SEE THE LEGENDS INFO")
- "This registration is protected" subtitle
- Sign Out button
- Home button
- Professional styled warning UI

**Example Flow:**
```
User Login:
  Email: john@example.com
  Registration: 2023001427 (PROTECTED)
  User Role: student
     ↓
  Protection Check
     ↓
  User is owner? NO
     ↓
  Redirect to /protected-registration
     ↓
  Show: "U CAN'T SEE THE LEGENDS INFO"
     ↓
  User can: Sign out or go home
```

### Owner Bypass

**Owners override all protection checks:**
```
Owner Login:
  Email: admin@example.com
  Registration: 2023001427 (PROTECTED)
  User Role: owner (from users table)
     ↓
  Protection Check
     ↓
  User is owner? YES ✅
     ↓
  Skip warning page
     ↓
  Redirect to dashboard
     ↓
  Full data access (no restrictions)
```

**Owner Capabilities:**
- ✅ Login with ANY protected registration
- ✅ Search any protected registration
- ✅ Manage the protection list itself
- ✅ Add/edit/remove protections

### Implementation Details

**File**: `src/app/auth/callback/route.ts`

Login protection check happens in the callback route:
```typescript
// After Google authentication
// Check if registration is protected
const { data: protection } = await insforge.database
  .from('protection_list')
  .select('protection_message, id')
  .eq('registration_number', registrationNumber)
  .single();

// If protected and not owner
if (protection && userRole !== 'owner') {
  // Store protection message in session
  session.protectionMessage = protection.protection_message;
  session.isProtected = true;
  
  // Redirect to warning page
  return NextResponse.redirect('/protected-registration');
}

// Otherwise allow login
return NextResponse.redirect('/dashboard');
```

**File**: `src/app/protected-registration/page.tsx`

Warning page component displays the message:
```typescript
export default function ProtectedRegistrationPage() {
  // Retrieves protection message from session
  // Displays warning with custom message
  // Provides sign out and home navigation
}
```

### Session Handling

When user is blocked:
1. Google authentication succeeds
2. Session created with minimal data
3. Protection message stored in session
4. Redirect to `/protected-registration`
5. User sees warning
6. Sign out clears session

When owner logs in:
1. Google authentication succeeds
2. Full session created with all data
3. No protection check (or check passes)
4. Redirect to `/dashboard`
5. Full access granted

---

## �🔒 How It Works

### Search Flow

1. **User searches for a student**
   ```
   GET /api/student/profile?regdno=2023001127
   ```

2. **Server checks protection list**
   - Looks up registration in `protection_list` table
   - If found, checks user role

3. **User is Owner?**
   - ✅ Yes → Returns full profile data
   - ❌ No → Returns 403 with custom message

4. **Frontend displays result**
   - Profile data shown to owners
   - Protection message shown to others

### Database Structure

**Table: `protection_list`**

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `registration_number` | VARCHAR(20) | Student reg number (unique) |
| `protection_message` | TEXT | Message shown to non-owners |
| `protected_by` | UUID | Owner who added protection |
| `created_at` | TIMESTAMP | When protection was added |
| `updated_at` | TIMESTAMP | Last update time |

**Indexes:**
- `registration_number` - For fast lookups
- `protected_by` - For owner queries

---

## 🚀 Integration Points

### Student Profile API
**File**: `src/app/api/student/profile/route.ts`

```typescript
// Checks protection before returning profile
if (isSearchingOther && searchRegdno) {
  const { data: protectionData } = await insforge.database
    .from("protection_list")
    .select("id, protection_message")
    .eq("registration_number", searchRegdno)
    .single();

  if (protectionData && userRole !== "owner") {
    return NextResponse.json({
      error: "PROTECTED_REGISTRATION",
      message: protectionData.protection_message
    }, { status: 403 });
  }
}
```

### Frontend Search Component
**File**: `src/components/dashboard/student-profile-search.tsx`

```typescript
// Handles 403 protection error
if (response.status === 403) {
  const errorData = await response.json();
  if (errorData.error === "PROTECTED_REGISTRATION") {
    toast({
      title: "⛔ Access Denied",
      description: errorData.message, // Shows custom message
      variant: "destructive",
    });
  }
}
```

---

## 🛠️ Management Features

### Add Multiple Protections Quickly

You can add multiple registrations by:
1. Opening add form
2. Entering registration + message
3. Click "Add Protection"
4. Form clears automatically
5. Repeat for next registration

### Search and Filter

- **Real-time filtering**: Type to search instantly
- **Partial match**: Search by any part of registration
- **Case-insensitive**: Works with any case

### View Details

- **Registration Number**: Displayed clearly
- **Protection Message**: Shows full message on hover
- **Created Date**: Shows when protection was added
- **Quick Remove**: Trash icon for instant removal

---

## 📋 Common Use Cases

### 1. Protect VIP/Important Students
```
Reg: 2023001127
Message: "This student profile is protected by request"
```

### 2. Privacy Protection
```
Reg: 2023001200
Message: "This profile is marked private"
```

### 3. Legacy/Test Data
```
Reg: 2023000001
Message: "This is test data and not available for viewing"
```

### 4. Special Circumstances
```
Reg: 2023001300
Message: "This registration requires special permission to view"
```

---

## ⚠️ Important Notes

### What Gets Protected?
- ✅ Student profile searches
- ✅ Registration number lookups
- ✅ Data visible to non-owner users

### What Doesn't Get Protected?
- ❌ Owner searches (always see data)
- ❌ Rate limiting (still applies)
- ❌ Search history (still logged)

### Protection Behavior

**When Protection Active:**
```
Non-Owner Search:
  Input:  Reg 2023001127
  Output: "This profile is protected" (403 error)
  Rate Limit: Still consumed

Owner Search:
  Input:  Reg 2023001127
  Output: Full profile data
  Rate Limit: Still consumed
```

**When Protection Removed:**
```
Non-Owner Search:
  Input:  Reg 2023001127
  Output: Full profile data
  Rate Limit: Consumed
```

---

## 🐛 Troubleshooting

### "Failed to fetch protection list"

**Cause**: API error or authentication issue

**Solution:**
1. Check browser console for specific error
2. Verify you're logged in with owner account
3. Check server logs in InsForge backend
4. Verify API endpoint is accessible

### "This registration is already protected"

**Cause**: Duplicate protection attempt

**Solution:**
1. Registration already in protection list
2. Use different registration number
3. Or remove existing protection first

### "Only owners can manage protection list"

**Cause**: Insufficient permissions

**Solution:**
1. Log in with owner account only
2. Contact owner if you need protection management

### Protection message not showing

**Cause**: Frontend not handling 403 error correctly

**Solution:**
1. Clear browser cache
2. Hard refresh (Ctrl+Shift+R)
3. Check if using latest version of app
4. Check browser console for errors

---

## 📊 Monitoring & Analytics

### View Protected Registrations
- Count shown at bottom of protection list page
- Filter to find specific registration
- Check creation date to see when added

### Check Protection History
- View all protected registrations in admin panel
- See who added protection (in database `protected_by` field)
- Timestamps show when each was added

### Monitor Search Access
- Combined with search history logs
- Protected searches still logged
- Can see attempts to access protected registrations

---

## 🔄 Migration from Hardcoded Protection

**Old Method (Removed):**
```typescript
// Hardcoded in login-form.tsx
if(["2023001127"].includes(data.regdno)){
  toast({ description: "U CAN'T SEE THE LEGENDS INFO" });
}
```

**New Method:**
- Uses `protection_list` database table
- Owner can manage dynamically
- Custom messages per registration
- Better centralized control

**Migration Steps Already Done:**
1. ✅ Created `protection_list` table
2. ✅ Removed hardcoded check from login-form
3. ✅ Updated profile API to check database
4. ✅ Added admin panel interface
5. ✅ Updated search component error handling

---

## 📝 Database Schema

```sql
CREATE TABLE IF NOT EXISTS protection_list (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_number VARCHAR(20) NOT NULL UNIQUE,
    protection_message TEXT NOT NULL,
    protected_by UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_protection_list_regdno
    ON protection_list(registration_number);

CREATE INDEX IF NOT EXISTS idx_protection_list_protected_by
    ON protection_list(protected_by);
```

---

## 🎓 Related Documentation

- [Rate Limiting Documentation](RATE_LIMITING_DOCUMENTATION.md) - Quota system
- [Search History Documentation](SEARCH_HISTORY_DOCUMENTATION.md) - Search logging
- [Owner Authentication](OWNER_AUTHENTICATION.md) - Owner/admin roles
- [README.md](README.md) - Project overview
