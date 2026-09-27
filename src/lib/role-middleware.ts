import { NextRequest, NextResponse } from "next/server";
import { getIdentityEmail, getSession } from "@/lib/session";
import { getUserRole, hasRole, type UserRole } from "@/lib/roles";

/**
 * Server-verified identity for admin routes.
 *
 * The email comes exclusively from first-party encrypted cookies — never from
 * a client-controlled header or body. The dashboard session cookie is the
 * primary source; the OTP identity cookie covers owners who reach /admin from
 * the choice page without a dashboard session (they skip the registration
 * step). The old pattern trusted the client-sent `x-user-email` header, which
 * let anyone claim any role by naming an owner's email. Every admin route
 * must resolve its actor through here, and the role is always re-read from
 * the database afterwards.
 */
export async function getSessionEmail(): Promise<string | null> {
  const session = await getSession();
  const email = (session?.email || session?.userEmail || "").toLowerCase().trim();
  if (email) {
    return email;
  }
  return getIdentityEmail();
}

/**
 * Resolve the session identity and require `requiredRole` (owner > admin > user).
 * Returns either the verified actor or a ready-to-return error response, so a
 * route handler reads:
 *
 *   const auth = await requireRole("owner");
 *   if (!auth.ok) return auth.response;
 */
export async function requireRole(
  requiredRole: UserRole
): Promise<{ ok: true; email: string; role: UserRole } | { ok: false; response: NextResponse }> {
  const email = await getSessionEmail();

  if (!email) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized: Not signed in" },
        { status: 401 }
      ),
    };
  }

  const role = await getUserRole(email);

  if (!hasRole(role, requiredRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Forbidden: You do not have permission to perform this action",
          requiredRole,
          userRole: role,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, email, role };
}

/**
 * Middleware to protect API routes based on user role
 * Usage:
 *   export const middleware = withRoleProtection('admin');
 *   export const config = { matcher: ['/api/admin/*'] };
 */
export function withRoleProtection(requiredRole: UserRole) {
  return async (request: NextRequest) => {
    try {
      // Server-verified identity: the session cookie decides, not a header.
      const email = await getSessionEmail();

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
 * Route-handler wrapper for role-based admin endpoints.
 * Usage:
 *   export const POST = withRoleAuth('admin', async (req, context, userInfo) => { ... });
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
      const auth = await requireRole(requiredRole);
      if (!auth.ok) return auth.response;

      // Call the handler with verified user info
      return await handler(request, context, { email: auth.email, role: auth.role });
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
