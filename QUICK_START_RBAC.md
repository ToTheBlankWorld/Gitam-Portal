# Role-Based Access Control - Quick Start Guide

## 🚀 What's New?

Your project now has a complete role-based access control system with three roles:
- **user** (default) - Regular users
- **admin** - Administrative access
- **owner** - Full system access

## 📁 New/Modified Files

### Created Files:
1. **`supabase/migrations/03_add_role_to_users.sql`** - Database migration adding role column
2. **`src/lib/roles.ts`** - Core role management functions
3. **`src/lib/role-middleware.ts`** - Middleware for protecting routes
4. **`src/lib/admin-utils.ts`** - Admin dashboard utilities
5. **`src/app/api/admin/update-user-role/route.ts`** - Admin API endpoint example
6. **`RBAC_IMPLEMENTATION.md`** - Complete documentation

### Modified Files:
1. **`src/app/api/auth/callback/route.ts`** - Added default role assignment
2. **`src/app/api/auth/check-user/route.ts`** - Returns user role

## 🔧 Setup Steps

### 1. Run the Database Migration
Execute this SQL in your Supabase database:

```bash
# Copy contents from: supabase/migrations/03_add_role_to_users.sql
# And run in Supabase SQL editor
```

Or directly in Supabase dashboard → SQL Editor:
```sql
-- Add role column to user_logins table
ALTER TABLE user_logins
ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'owner'));

CREATE INDEX IF NOT EXISTS idx_user_logins_role ON user_logins(role);
```

### 2. Assign Initial Admin/Owner
Set yourself as owner in Supabase:

```sql
UPDATE user_logins 
SET role = 'owner' 
WHERE email = 'your-email@example.com';
```

### 3. Restart Your Application
```bash
npm run dev
```

## 💡 Common Usage Examples

### Check User Role in API
```typescript
import { getUserRole, hasRole } from '@/lib/roles';

// Get user role
const userRole = await getUserRole('user@example.com');

// Check if user has permission
if (hasRole(userRole, 'admin')) {
  // User is admin or owner
}
```

### Protect an API Route
```typescript
// src/app/api/admin/some-action/route.ts
import { withRoleAuth } from '@/lib/role-middleware';
import { NextRequest, NextResponse } from 'next/server';

export const POST = withRoleAuth('admin', async (req, ctx, userInfo) => {
  // Only admin or owner can execute this
  console.log(`Action by: ${userInfo.email}`);
  return NextResponse.json({ success: true });
});
```

### Get All Users (Admin Panel)
```typescript
import { getAdminUsersList, getRoleDistribution } from '@/lib/admin-utils';

const users = await getAdminUsersList();
const stats = await getRoleDistribution();
// { user: 150, admin: 5, owner: 1 }
```

### Update User Role
```typescript
import { updateUserRole } from '@/lib/roles';

// Promote user to admin
const success = await updateUserRole('user@example.com', 'admin');
```

### On Frontend - After Login
```typescript
// Check role to show/hide features
const response = await fetch('/api/auth/check-user', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: userEmail })
});

const { role, isReturningUser } = await response.json();

if (role === 'admin') {
  // Show admin menu
}
```

## 🔐 Role Hierarchy

```
owner   → Can do everything, assign roles, manage system
  ↓
admin   → Can manage users, access admin features
  ↓
user    → Can access basic features (default)
```

Functions like `hasRole()` respect this hierarchy:
```typescript
hasRole('admin', 'user')  // true (admin can do user tasks)
hasRole('user', 'admin')  // false (user cannot do admin tasks)
```

## 📊 Admin Utilities Available

```typescript
import * as adminUtils from '@/lib/admin-utils';

// List all users
await adminUtils.getAdminUsersList();

// Get role statistics
await adminUtils.getRoleDistribution();
// Returns: { user: 100, admin: 5, owner: 1 }

// Search users
await adminUtils.searchUsers('john@example.com');

// Get paginated users by role
await adminUtils.getUsersByRoleWithPagination('admin', 1, 20);

// Deactivate/reactivate users
await adminUtils.deactivateUser('user@example.com');
await adminUtils.reactivateUser('user@example.com');

// Get login statistics
await adminUtils.getLoginStats();
```

## 🛠️ Advanced: Creating Admin API Endpoints

Example endpoint that only admins can access:

```typescript
// src/app/api/admin/manage-features/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { withRoleAuth } from '@/lib/role-middleware';

export const POST = withRoleAuth('admin', async (req, ctx, userInfo) => {
  // userInfo = { email, role }
  
  const body = await req.json();
  
  // Only executes if user is admin or owner
  // Responds with 403 Forbidden if not
  
  return NextResponse.json({ success: true });
});
```

## 🚨 Security Reminders

1. ✅ Always use `withRoleAuth()` to protect sensitive endpoints
2. ✅ Check roles in both frontend and backend
3. ✅ Only owners can assign the 'owner' role
4. ✅ Default role is 'user' - must be promoted explicitly
5. ✅ Use environment variables for API keys (already configured)

## 📞 Need Help?

Check the comprehensive documentation in `RBAC_IMPLEMENTATION.md` for:
- Complete API reference
- Database schema details
- Migration instructions
- Type definitions
- SQL examples
- Error handling

## 🎯 Next Steps

1. ✅ Run the database migration (SQL from step 1)
2. ✅ Assign yourself as owner (SQL from step 2)
3. ✅ Restart the application
4. ✅ Start using role functions in your code!

Happy coding! 🚀
