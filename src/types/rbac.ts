/**
 * Central type definitions for Role-Based Access Control (RBAC)
 * Import from this file to ensure type consistency across your app
 */

/** User role type - represents the three access levels */
export type UserRole = 'user' | 'admin' | 'owner';

/** User object with role information */
export interface UserWithRole {
  id: string;
  email: string;
  role: UserRole;
  registration_number?: string;
  full_name?: string;
}

/** Database user object with all fields */
export interface DatabaseUser extends UserWithRole {
  auth_provider: string;
  login_count: number;
  first_login_at: string;
  last_login_at: string;
  oauth_consent_given: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Admin API response for user listing */
export interface AdminUserResponse {
  success: boolean;
  users: DatabaseUser[];
  requestedBy: string;
}

/** Role update request payload */
export interface UpdateRolePayload {
  email: string;
  targetEmail: string;
  newRole: UserRole;
}

/** Role update response */
export interface UpdateRoleResponse {
  success: boolean;
  message: string;
  targetEmail: string;
  newRole: UserRole;
  updatedBy: string;
}

/** Role statistics */
export interface RoleStats {
  user: number;
  admin: number;
  owner: number;
}

/** User login check response */
export interface CheckUserResponse {
  success: boolean;
  isReturningUser: boolean;
  email: string;
  role: UserRole;
}

/** Session data stored in cookies */
export interface SessionData {
  userId: string;
  studentId: string;
  studentName: string;
  email: string;
  role?: UserRole;
  isFirstLogin: boolean;
  expiresAt: number;
}

/** Auth callback request */
export interface AuthCallbackPayload {
  regdno: string;
  email: string;
}

/** Auth callback response */
export interface AuthCallbackResponse {
  success: boolean;
  isFirstLogin: boolean;
  student: {
    id: string;
    registrationNumber: string;
    email: string;
  };
}

/** Protected route context with user info */
export interface RouteAuthContext {
  email: string;
  role: UserRole;
}

/** Admin pagination options */
export interface PaginationOptions {
  page?: number;
  limit?: number;
}

/** Paginated response */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  pages: number;
  currentPage: number;
}

/** Role distribution stats */
export interface RoleDistribution {
  user: number;
  admin: number;
  owner: number;
}

/** Login statistics */
export interface LoginStats {
  totalActiveUsers: number;
  loginsToday: number;
  timestamp: string;
}

// Export type guards
export function isUserRole(value: any): value is UserRole {
  return ['user', 'admin', 'owner'].includes(value);
}

export function isUserWithRole(value: any): value is UserWithRole {
  return (
    value &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    isUserRole(value.role)
  );
}

// Role hierarchy constants
export const ROLE_HIERARCHY: Record<UserRole, number> = {
  user: 1,
  admin: 2,
  owner: 3,
};

export const ROLES = ['user', 'admin', 'owner'] as const;

// User permissions (base level)
const USER_PERMISSIONS = [
  'view:own_profile',
  'view:dashboard',
  'view:courses',
  'view:attendance',
];

// Admin permissions (includes user permissions)
const ADMIN_PERMISSIONS = [
  'view:all_users',
  'update:user_role',
  'manage:courses',
  'view:reports',
  'manage:announcements',
  ...USER_PERMISSIONS,
];

// Owner permissions (includes admin permissions)
const OWNER_PERMISSIONS = [
  'manage:system',
  'manage:admins',
  'delete:users',
  'view:audit_logs',
  'manage:database',
  ...ADMIN_PERMISSIONS,
];

// Permission definitions (can be extended based on your needs)
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  user: USER_PERMISSIONS,
  admin: ADMIN_PERMISSIONS,
  owner: OWNER_PERMISSIONS,
};
