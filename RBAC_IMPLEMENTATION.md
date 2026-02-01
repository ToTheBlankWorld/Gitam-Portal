# Role-Based Access Control (RBAC) Implementation

## Overview

This project now implements a role-based access control system with three tiers:
- **user** (default) - Regular users
- **admin** - Administrative users with elevated permissions
- **owner** - Full system access

## Database Schema

### New Table Column

A `role` column has been added to the `user_logins` table:

```sql
ALTER TABLE user_logins ADD COLUMN role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'owner'));
```

**Default Role**: New users are assigned the `user` role by default during signup.

## File Changes

### 1. Database Migration
**File**: `supabase/migrations/03_add_role_to_users.sql`
- Adds role column to `user_logins` table
- Creates an index on role for faster queries
- Creates a `users_with_roles` view for easier role-based queries
- Updates RLS (Row Level Security) policies

### 2. Auth Callback
**File**: `src/app/api/auth/callback/route.ts`
- Updated to include `role: "user"` when creating new user accounts
- Includes role in session data for quick access

### 3. Check User Route
**File**: `src/app/api/auth/check-user/route.ts`
- Now returns the user's role in the response
- Allows frontend to determine user permissions early

### 4. New Utility Functions
**File**: `src/lib/roles.ts`

Available functions:

#### `getUserRole(email: string): Promise<UserRole>`
Get a user's role from the database.
```typescript
const role = await getUserRole('user@example.com');
```

#### `getUserWithRole(email: string): Promise<UserWithRole | null>`
Get full user information including role.
```typescript
const user = await getUserWithRole('user@example.com');
// { id, email, role, registration_number, full_name }
```

#### `updateUserRole(email: string, newRole: UserRole): Promise<boolean>`
Update a user's role (admin/owner only).
```typescript
await updateUserRole('user@example.com', 'admin');
```

#### `hasRole(userRole: UserRole, requiredRole: UserRole): boolean`
Check if user has the required role or higher. Uses role hierarchy: owner > admin > user.
```typescript
if (hasRole('admin', 'user')) {
  // Admin can do user tasks
}
```

#### `getUsersByRole(role: UserRole): Promise<UserWithRole[]>`
Get all active users with a specific role.
```typescript
const admins = await getUsersByRole('admin');
```

#### `getRoleStats(): Promise<Record<UserRole, number>>`
Get statistics on how many users have each role.
```typescript
const stats = await getRoleStats();
// { user: 150, admin: 5, owner: 1 }
```

### 5. Middleware
**File**: `src/lib/role-middleware.ts`

#### `withRoleAuth(requiredRole, handler)`
Wraps an API route handler to require a specific role.

**Example:**
```typescript
export const POST = withRoleAuth('admin', async (request, context, userInfo) => {
  // Only admin or owner can reach here
  const { email, role } = userInfo;
  // Your handler code
});
```

#### `withRoleProtection(requiredRole)`
Middleware to protect Next.js routes.

**Example:**
```typescript
export const middleware = withRoleProtection('admin');
export const config = { matcher: ['/api/admin/*'] };
```

### 6. Example Admin Endpoint
**File**: `src/app/api/admin/update-user-role/route.ts`

This endpoint demonstrates role-based access control:
- **POST** - Update a user's role (requires admin role)
- **GET** - List all users (requires admin role)

**Usage:**
```bash
# Update user role
curl -X POST http://localhost:3000/api/admin/update-user-role \
  -H "Content-Type: application/json" \
  -d '{
    "email": "your@email.com",
    "targetEmail": "user@example.com",
    "newRole": "admin"
  }'
```

## Role Hierarchy

The system uses a role hierarchy where higher roles can perform lower-role actions:

```
owner (3) ✓ Can do everything
  ↓
admin (2) ✓ Can do admin tasks
  ↓
user (1) ✓ Can use basic features
```

## Using Roles in Your Application

### Check User Role Before Action
```typescript
import { getUserRole, hasRole } from '@/lib/roles';

const userRole = await getUserRole(userEmail);

if (hasRole(userRole, 'admin')) {
  // Show admin panel
}
```

### Protect API Routes
```typescript
import { withRoleAuth } from '@/lib/role-middleware';

export const POST = withRoleAuth('admin', async (req, ctx, userInfo) => {
  // Only admin/owner can execute this
  console.log(`Admin ${userInfo.email} performed action`);
  return NextResponse.json({ success: true });
});
```

### Frontend Integration
After checking user, get their role:
```typescript
const response = await fetch('/api/auth/check-user', {
  method: 'POST',
  body: JSON.stringify({ email: userEmail })
});

const { role, isReturningUser } = await response.json();
// Use role to show/hide UI elements
```

## Security Notes

1. **Role Assignment**: Only owners can assign the 'owner' role
2. **Database RLS**: Row-level security policies enforce access control
3. **Service Key**: Admin endpoints use `SUPABASE_SERVICE_ROLE_KEY` for database access
4. **Default Role**: All new users start as 'user' - must be promoted by admin/owner

## Migration to Production

When deploying:

1. Run the migration SQL on your Supabase database:
   ```sql
   -- From: supabase/migrations/03_add_role_to_users.sql
   ```

2. Set initial admin/owner accounts manually in Supabase console:
   ```sql
   UPDATE user_logins SET role = 'owner' WHERE email = 'owner@example.com';
   UPDATE user_logins SET role = 'admin' WHERE email IN ('admin1@example.com', 'admin2@example.com');
   ```

3. Deploy the code changes

## Type Definitions

```typescript
type UserRole = "user" | "admin" | "owner";

interface UserWithRole {
  id: string;
  email: string;
  role: UserRole;
  registration_number?: string;
  full_name?: string;
}
```

## Database Queries

### Find all admins
```sql
SELECT * FROM user_logins WHERE role = 'admin' AND is_active = TRUE;
```

### Count users by role
```sql
SELECT role, COUNT(*) as count FROM user_logins WHERE is_active = TRUE GROUP BY role;
```

### Update user role
```sql
UPDATE user_logins SET role = 'admin', updated_at = NOW() WHERE email = 'user@example.com';
```

### View active users with roles
```sql
SELECT * FROM users_with_roles;
```
