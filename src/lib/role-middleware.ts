import { NextRequest, NextResponse } from "next/server";
import { getUserRole, hasRole, type UserRole } from "@/lib/roles";

/**
 * Middleware to protect API routes based on user role
 * Usage: 
 *   export const middleware = withRoleProtection('admin');
 *   export const config = { matcher: ['/api/admin/*'] };
 */
export function withRoleProtection(requiredRole: UserRole) {
  return async (request: NextRequest) => {
    try {
      // Get email from cookies or headers
      const email = request.headers.get("x-user-email");
      
      if (!email) {
        return NextResponse.json(
          { error: "Unauthorized: No user email found" },
          { status: 401 }
        );
      }

      // Get user's role from database
      const userRole = await getUserRole(email);

      // Check if user has required role
      if (!hasRole(userRole, requiredRole)) {
        return NextResponse.json(
          { 
            error: "Forbidden: Insufficient permissions",
            requiredRole,
            userRole,
          },
          { status: 403 }
        );
      }

      // Add role information to headers for use in the route handler
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set("x-user-role", userRole);

      // Continue to the next handler
      return NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      });
    } catch (error) {
      console.error("[Middleware] Role protection error:", error);
      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
  };
}

/**
 * Middleware factory for creating role-based route handlers
 * Usage:
 *   export const POST = withRoleAuth('admin', async (req, res, userInfo) => {
 *     // Your handler code
 *   });
 */
export function withRoleAuth(
  requiredRole: UserRole,
  handler: (
    request: NextRequest,
    context: any,
    userInfo: { email: string; role: UserRole }
  ) => Promise<Response>
) {
  return async (request: NextRequest, context: any) => {
    try {
      // Get email from request (from callback/session)
      const body = await request.json().catch(() => ({}));
      const email = body.email || request.headers.get("x-user-email");

      if (!email) {
        return NextResponse.json(
          { error: "Unauthorized: No email provided" },
          { status: 401 }
        );
      }

      // Get user's role
      const userRole = await getUserRole(email);

      // Check if user has required role
      if (!hasRole(userRole, requiredRole)) {
        return NextResponse.json(
          {
            error: "Forbidden: You do not have permission to perform this action",
            requiredRole,
            userRole,
          },
          { status: 403 }
        );
      }

      // Call the handler with user info
      return await handler(request, context, { email, role: userRole });
    } catch (error) {
      console.error("[Role Auth] Error:", error);
      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
  };
}

/**
 * Helper to get user role from request headers or context
 */
export function getUserRoleFromRequest(request: NextRequest): UserRole {
  const role = request.headers.get("x-user-role") as UserRole;
  return role || "user";
}
